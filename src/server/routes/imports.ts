/**
 * Imports (`docs/07-api-design.md` §5).
 *
 * An import IS a source document version — there is no separate table, and
 * `importId` is that version's id. `POST` returns `202 Accepted` with a
 * resource to poll; the review screen opens immediately on upload and the cards
 * appear as extraction progresses.
 */
import type { Hono } from "hono";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { employers, factFlags, facts, importChunks, projects, sourceDocuments, sourceDocumentVersions } from "../db/schema";
import { ApiError, conflict, notFound, validationFailed, pathParam, violatesUnique } from "../http/errors";
import { routes } from "../http/registry";
import { newId } from "../http/ids";
import { parseBody } from "../services/validate";
import { CREDITS_REASON } from "../services/model-credits";
import { requireOwnedEmployer } from "./record";
import { factOfFlag, openFlags } from "./flags";
import { employerSetByHand } from "../services/employer";
import { flagRepeats, settleRepeats } from "../services/repeats";
import type { OverlapPools } from "../services/overlap";
import { extractUpload } from "~/pipeline/text";
import { MAX_BATCH_BYTES, MAX_IMPORT_WRITE_BYTES, importRefusal, importWriteBytes } from "~/shared/import-file";
import { IMPORT_STOPPED, runImport } from "~/pipeline/import";
import { IMPORT_LOST_AFTER_MS, ensureWorkflow, failLostImports, recoverActiveImport, startNextImport, type LaunchImport } from "~/pipeline/queue";
import type { AppEnv, Bindings } from "../env";
import type { Db } from "../db/client";
import type { ModelSeam } from "~/model/types";
import { CREDITS_EXHAUSTED_MESSAGE } from "~/model/types";
import type { Context } from "hono";
import { z } from "zod";

/**
 * `null` is the answer `No project` or `No employer`, and the only way back to
 * unfiled. A field left out is left as it is, so changing the employer does
 * not need the project restated (`docs/07` §5).
 */
const refileBody = z
  .object({
    projectId: z.string().trim().min(1).nullable().optional(),
    employerId: z.string().trim().min(1).nullable().optional(),
  })
  .refine((body) => body.projectId !== undefined || body.employerId !== undefined, {
    message: "Choose a project or an employer to file this document under.",
    path: ["projectId"],
  });

/** How a document's employer is named: as Screen 1's employer picker names it. */
const employerName = sql<string>`coalesce(${employers.nameLatin}, ${employers.nameJa})`;
const TOO_LARGE_AFTER_EXTRACTION = "That file is too large to store after text extraction. Choose a smaller document.";

export function registerImportRoutes(app: Hono<AppEnv>) {
  const api = routes(app);

  api.post("/api/imports", async (c) => {
    const user = c.get("user");
    const db = c.get("db");

    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw validationFailed("Choose a file to import.", ["file"]);
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw validationFailed("Choose a file to import.", ["file"]);

    const projectId = stringOrNull(form.get("projectId"));
    const employerId = stringOrNull(form.get("employerId"));
    const sourceDocumentId = stringOrNull(form.get("sourceDocumentId"));

    // A foreign key alone would let one user file a document under another
    // user's project. Ownership is checked in the same query that reads it.
    if (projectId) {
      const [owned] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.userId, user.id), eq(projects.id, projectId)))
        .limit(1);
      if (!owned) throw notFound("That project");
    }
    // The same for the employer every fact extracted from it will read through.
    if (employerId) await requireOwnedEmployer(db, user.id, employerId);

    // Type and size are rejected here, before storage and before a single model
    // token is spent — the author is never billed for a doomed import.
    const upload = await extractUpload(file);
    if (importWriteBytes(upload.byteSize, upload.text) > MAX_IMPORT_WRITE_BYTES) {
      throw validationFailed(TOO_LARGE_AFTER_EXTRACTION, ["file"]);
    }

    let documentId = sourceDocumentId;
    let versionNo = 1;
    let isNewDocument = true;
    if (documentId) {
      const [existing] = await db
        .select({ id: sourceDocuments.id })
        .from(sourceDocuments)
        .where(and(eq(sourceDocuments.userId, user.id), eq(sourceDocuments.id, documentId)))
        .limit(1);
      if (!existing) throw notFound("That document");
      const [newest] = await db
        .select({ versionNo: sourceDocumentVersions.versionNo, status: sourceDocumentVersions.importStatus })
        .from(sourceDocumentVersions)
        .where(
          and(
            eq(sourceDocumentVersions.userId, user.id),
            eq(sourceDocumentVersions.sourceDocumentId, documentId),
          ),
        )
        .orderBy(desc(sourceDocumentVersions.versionNo))
        .limit(1);
      // The diff baseline would still be incomplete. A failed newest version does
      // not refuse: its text was stored before extraction began.
      if (newest && isRunning(newest.status)) {
        throw conflict(`Wait for v${newest.versionNo} to finish extracting.`, {
          versionNo: newest.versionNo,
        });
      }
      versionNo = (newest?.versionNo ?? 0) + 1;
      isNewDocument = false;
    }
    // A first import creates the document; a re-import is a new version of one
    // that already exists.
    documentId ??= newId("sourceDocument");

    const versionId = newId("sourceDocumentVersion");
    const version = db.insert(sourceDocumentVersions).values({
      id: versionId,
      userId: user.id,
      sourceDocumentId: documentId,
      versionNo,
      originalBytes: Buffer.from(await file.arrayBuffer()),
      extractedText: upload.text,
      // A version is never re-extracted in place; a parser upgrade makes a NEW
      // version, because stale offsets still resolve to *some* text.
      extractorVersion: upload.extractorVersion,
      byteSize: upload.byteSize,
      wordCount: upload.wordCount,
      batchId: versionId,
      importStatus: "queued",
    });

    // Two tables, one transaction. A failure between them would leave a source
    // document with no version — a row the author can see and cannot use.
    if (isNewDocument) {
      await db.batch([
        db.insert(sourceDocuments).values({
          id: documentId,
          userId: user.id,
          projectId,
          // Set on the document only. Its facts are written with no employer of
          // their own and read this one through it (`docs/04` §3.12).
          employerId,
          filename: file.name,
          mimeType: upload.mimeType,
        }),
        version,
      ]);
    } else {
      // The running check above is a read, then this insert, with no lock
      // between them. Two simultaneous re-imports can both pass it; the unique
      // index lets one version through, and the other lost to a version that is
      // now queued.
      try {
        await version;
      } catch (err) {
        if (!violatesUnique(err, "sdv_document_version_uq")) throw err;
        throw conflict(`Wait for v${versionNo} to finish extracting.`, { versionNo });
      }
    }

    await startImport(importStart(c));

    return c.json(
      {
        importId: versionId,
        sourceDocumentId: documentId,
        versionNo,
        status: "queued",
        isReimport: versionNo > 1,
      },
      202,
    );
  });

  api.post("/api/imports/batch", async (c) => {
    const userId = c.get("user").id;
    const db = c.get("db");
    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw validationFailed("Choose files to import.", ["file"]);
    }
    const files = form.getAll("file");
    const filings = form.getAll("filing");
    if (!files.length || files.length !== filings.length) {
      throw validationFailed("Choose files to import.", ["file"]);
    }
    const uploads = files.filter((entry): entry is File => entry instanceof File);
    if (uploads.length !== files.length) {
      throw validationFailed("Choose files to import.", ["file"]);
    }
    if (uploads.reduce((total, entry) => total + entry.size, 0) > MAX_BATCH_BYTES) {
      throw validationFailed(
        `The files together exceed ${MAX_BATCH_BYTES / 1024 / 1024} MB, more than one import can store at once. Choose a smaller set and import the rest after.`,
        ["file"],
      );
    }
    const batchId = newId("importBatch");
    const importedAt = new Date();
    const results: { importId?: string; reason?: string }[] = [];
    const writes: any[] = [];
    let writeBytes = 0;
    for (const [index, entry] of uploads.entries()) {
      let filing: { projectId?: string; employerId?: string };
      try {
        filing = JSON.parse(String(filings[index]));
        if (!filing || typeof filing !== "object" ||
            (filing.projectId !== undefined && typeof filing.projectId !== "string") ||
            (filing.employerId !== undefined && typeof filing.employerId !== "string")) throw new Error();
      } catch {
        results.push({ reason: "Choose a valid project and employer." });
        continue;
      }
      const refusal = importRefusal(entry);
      if (refusal) {
        results.push({ reason: refusal });
        continue;
      }
      if (filing.projectId) {
        const [owned] = await db.select({ id: projects.id }).from(projects)
          .where(and(eq(projects.userId, userId), eq(projects.id, filing.projectId))).limit(1);
        if (!owned) {
          results.push({ reason: "That project was not found." });
          continue;
        }
      }
      if (filing.employerId) {
        const [owned] = await db.select({ id: employers.id }).from(employers)
          .where(and(eq(employers.userId, userId), eq(employers.id, filing.employerId))).limit(1);
        if (!owned) {
          results.push({ reason: "That employer was not found." });
          continue;
        }
      }
      let upload;
      try {
        upload = await extractUpload(entry);
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        results.push({ reason: err.message });
        continue;
      }
      const fileWriteBytes = importWriteBytes(upload.byteSize, upload.text);
      if (fileWriteBytes > MAX_IMPORT_WRITE_BYTES) {
        results.push({ reason: TOO_LARGE_AFTER_EXTRACTION });
        continue;
      }
      if (writeBytes + fileWriteBytes > MAX_IMPORT_WRITE_BYTES) {
        results.push({ reason: "That file would make this import too large. Import it separately." });
        continue;
      }
      writeBytes += fileWriteBytes;
      const documentId = newId("sourceDocument");
      const versionId = newId("sourceDocumentVersion");
      writes.push(db.insert(sourceDocuments).values({
        id: documentId, userId, projectId: filing.projectId || null,
        employerId: filing.employerId || null, filename: entry.name, mimeType: upload.mimeType,
      }));
      writes.push(db.insert(sourceDocumentVersions).values({
        id: versionId, userId, sourceDocumentId: documentId, versionNo: 1,
        originalBytes: Buffer.from(await entry.arrayBuffer()), extractedText: upload.text,
        extractorVersion: upload.extractorVersion, byteSize: upload.byteSize, wordCount: upload.wordCount,
        importStatus: "queued", batchId, batchOrder: index, importedAt,
      }));
      results.push({ importId: versionId });
    }
    if (writes.length) {
      await db.batch(writes as [any, ...any[]]);
      await startImport(importStart(c));
    }
    return c.json({ results }, 202);
  });

  /**
   * Screen 8, Documents. Grouped by source document, because re-import acts on a
   * document. Filenames, counts and the stored failure reason only: no source
   * text, and no fact claim.
   */
  api.get("/api/imports", async (c) => {
    await settleLostImports(c);
    if (c.env.IMPORT_WORKFLOW) await startImport(importStart(c));
    const user = c.get("user");
    const db = c.get("db");

    const documents = await db
      .select({
        id: sourceDocuments.id,
        filename: sourceDocuments.filename,
        mimeType: sourceDocuments.mimeType,
        projectId: projects.id,
        projectName: projects.name,
        employerId: employers.id,
        employerName,
      })
      .from(sourceDocuments)
      .leftJoin(projects, and(eq(projects.id, sourceDocuments.projectId), eq(projects.userId, user.id)))
      .leftJoin(employers, and(eq(employers.id, sourceDocuments.employerId), eq(employers.userId, user.id)))
      .where(eq(sourceDocuments.userId, user.id));

    const versions = await db
      .select({
        id: sourceDocumentVersions.id,
        sourceDocumentId: sourceDocumentVersions.sourceDocumentId,
        versionNo: sourceDocumentVersions.versionNo,
        importedAt: sourceDocumentVersions.importedAt,
        status: sourceDocumentVersions.importStatus,
        wordCount: sourceDocumentVersions.wordCount,
        changedRegionShare: sourceDocumentVersions.changedRegionShare,
        chunksTotal: sourceDocumentVersions.chunksTotal,
        chunksDone: sourceDocumentVersions.chunksDone,
        extractorVersion: sourceDocumentVersions.extractorVersion,
        importError: sourceDocumentVersions.importError,
      })
      .from(sourceDocumentVersions)
      .where(eq(sourceDocumentVersions.userId, user.id))
      .orderBy(desc(sourceDocumentVersions.versionNo));

    // Counted on the read. Nothing records that a review finished, so `open` is
    // the number of facts still `candidate`.
    const counts = await db
      .select({
        versionId: facts.sourceDocumentVersionId,
        accepted: sql<number>`count(*) filter (where ${facts.status} = 'accepted')::int`,
        rejected: sql<number>`count(*) filter (where ${facts.status} = 'rejected')::int`,
        open: sql<number>`count(*) filter (where ${facts.status} = 'candidate')::int`,
      })
      .from(facts)
      .where(and(eq(facts.userId, user.id), isNotNull(facts.sourceDocumentVersionId)))
      .groupBy(facts.sourceDocumentVersionId);
    const countsByVersion = new Map(counts.map((row) => [row.versionId, row]));

    // Which versions stopped on a chunk. The listing's `error` carries the same
    // code as the import's own status, and the code turns on this.
    const failedChunks = await db
      .selectDistinct({ versionId: importChunks.sourceDocumentVersionId })
      .from(importChunks)
      .where(and(eq(importChunks.userId, user.id), eq(importChunks.status, "failed")));
    const stoppedOnChunk = new Set(failedChunks.map((row) => row.versionId));

    const listed = documents
      .map((document) => {
        const own = versions
          .filter((v) => v.sourceDocumentId === document.id)
          .map((v) => {
            const { accepted = 0, rejected = 0, open = 0 } = countsByVersion.get(v.id) ?? {};
            return {
              importId: v.id,
              versionNo: v.versionNo,
              importedAt: v.importedAt.toISOString(),
              status: v.status,
              wordCount: v.wordCount,
              changedRegionShare: v.changedRegionShare,
              chunksTotal: v.chunksTotal,
              chunksDone: v.chunksDone,
              extractorVersion: v.extractorVersion,
              facts: { accepted, rejected, open },
              error: importFailure(v.status, v.importError, accepted + rejected + open, stoppedOnChunk.has(v.id)),
            };
          });
        const newest = own[0];
        return {
          sourceDocumentId: document.id,
          filename: document.filename,
          mimeType: document.mimeType,
          project: document.projectId ? { id: document.projectId, name: document.projectName! } : null,
          // The document's own, never resolved through its project: it is what
          // Screen 8 refiles.
          employer: document.employerId ? { id: document.employerId, name: document.employerName } : null,
          lastImportedAt: newest?.importedAt ?? "",
          openCandidates: own.reduce((sum, v) => sum + v.facts.open, 0),
          reimportable: !newest || !isRunning(newest.status),
          versions: own,
        };
      })
      .sort((a, b) => b.lastImportedAt.localeCompare(a.lastImportedAt));

    return c.json({
      openCandidates: listed.reduce((sum, d) => sum + d.openCandidates, 0),
      documents: listed,
    });
  });

  /**
   * The sidebar's badge, and nothing else (`docs/07` §5, `docs/10` Screen 8).
   *
   * The sidebar is on screen on every sidebar screen, so reading its one number
   * from the listing above fetched every document, every version and every fact
   * count on Home, Record and Skills — and polled all of it while an import ran.
   * Two aggregates in one round trip answer the same question.
   *
   * REGISTERED BEFORE `/api/imports/:id`. Hono resolves a static segment against
   * a sibling parameter by registration order, not by specificity, so the order
   * of these two calls is what keeps `summary` from being read as an import id.
   * The test "answers the summary rather than reading `summary` as an import id"
   * is what makes that real rather than remembered.
   */
  api.get("/api/imports/summary", async (c) => {
    const user = c.get("user");
    const db = c.get("db");

    // First, so `running` below is read after it: a version whose run went
    // silent past a step's bound is failed, and the sidebar stops polling.
    const [lost, [candidates], running, [flagged]] = await db.batch([
      lostImports(db, user.id),
      db
        .select({ open: sql<number>`count(*)::int` })
        .from(facts)
        .where(
          and(
            eq(facts.userId, user.id),
            eq(facts.status, "candidate"),
            isNotNull(facts.sourceDocumentVersionId),
          ),
        ),
      // Existence, not a count: the sidebar only asks whether to keep polling.
      db
        .select({ id: sourceDocumentVersions.id })
        .from(sourceDocumentVersions)
        .where(
          and(
            eq(sourceDocumentVersions.userId, user.id),
            inArray(sourceDocumentVersions.importStatus, [...RUNNING_STATUSES]),
          ),
        )
        .limit(1),
      db
        .select({ open: sql<number>`count(*)::int` })
        .from(factFlags)
        .innerJoin(facts, factOfFlag(user.id))
        .where(openFlags(user.id)),
    ]);
    if (lost.length > 0) await afterLostImports(c, lost);

    return c.json({
      openCandidates: candidates?.open ?? 0,
      running: running.length > 0,
      /** Flags not yet marked checked: the number beside `Flagged` (issue #57). */
      openFlags: flagged?.open ?? 0,
    });
  });

  api.get("/api/imports/:id", async (c) => {
    await settleLostImports(c);
    if (c.env.IMPORT_WORKFLOW) await startImport(importStart(c));
    const status = await importStatus(c.get("db"), c.get("user").id, pathParam(c, "id"));
    return c.json(status);
  });

  api.post("/api/imports/:id/retry", async (c) => {
    const user = c.get("user");
    const db = c.get("db");
    const versionId = pathParam(c, "id");
    await requireVersion(db, user.id, versionId);

    // Resume from the first failed step. Chunks already marked done are never
    // re-sent, so the author does not pay again for work that succeeded.
    //
    // Two tables, one transaction: a version reopened without its failed chunks
    // reopened would report itself as running and then never run them.
    const now = new Date();
    await db.batch([
      db
        .update(importChunks)
        .set({ status: "pending", error: null, updatedAt: now })
        .where(
          and(
            eq(importChunks.userId, user.id),
            eq(importChunks.sourceDocumentVersionId, versionId),
            eq(importChunks.status, "failed"),
          ),
        ),
      db
        .update(sourceDocumentVersions)
        .set({ importStatus: "queued", importError: null, updatedAt: now })
        // Only a failed import goes back in the queue. One still waiting or
        // being read is left as it is: requeued mid-read, it would be claimed
        // and read a second time beside itself.
        .where(
          and(
            eq(sourceDocumentVersions.userId, user.id),
            eq(sourceDocumentVersions.id, versionId),
            eq(sourceDocumentVersions.importStatus, "failed"),
          ),
        ),
    ]);

    await startImport(importStart(c));
    return c.json(await importStatus(db, user.id, versionId));
  });

  /**
   * Ends the review. Backs the finish button in the header and the one in the
   * footer, which carry one label (`Done` or `Finish later`, #217) — one action,
   * two affordances.
   * Idempotent: it is a one-click action on a screen where a double-click is
   * likely.
   */
  api.post("/api/imports/:id/finish", async (c) => {
    const user = c.get("user");
    const db = c.get("db");
    const versionId = pathParam(c, "id");
    await requireVersion(db, user.id, versionId);

    const [{ accepted } = { accepted: 0 }] = await db
      .select({ accepted: sql<number>`count(*) filter (where ${facts.status} = 'accepted')::int` })
      .from(facts)
      .where(and(eq(facts.userId, user.id), eq(facts.sourceDocumentVersionId, versionId)));

    return c.json({ importId: versionId, acceptedFacts: accepted });
  });

  /**
   * Refiling a document (`docs/07` §5). Its project and its employer are the
   * only things about a source document that change after import, and the body
   * names either or both.
   *
   * **The project** is copied onto every fact extracted from every one of the
   * document's versions, so the document and its facts move together, in one
   * batch. A fact's project has always been its document's, snapshotted at
   * extraction (`import.ts` reads `project_id` per chunk); this keeps that rule
   * true by making the following happen more than once rather than by giving a
   * fact a project of its own.
   *
   * **The employer** is written on the document alone. A fact reads it through
   * the document unless its employer was set on its card, so there is no copy
   * to move and a hand-set employer, `No employer` included, stays where it is
   * (`docs/04` §3.12).
   *
   * **A project change is refused while the newest version is running**, in
   * the words a re-import is refused in. A chunk that read the old project
   * before the move and inserted its facts after it would leave those facts
   * behind, filed under a project the document is no longer under, and nothing
   * would say so. An employer change has no such window, and is not refused.
   */
  api.patch("/api/source-documents/:id", async (c) => {
    const user = c.get("user");
    const db = c.get("db");
    const id = pathParam(c, "id");
    const body = await parseBody(c, refileBody);

    const [document] = await db
      .select({ id: sourceDocuments.id })
      .from(sourceDocuments)
      .where(and(eq(sourceDocuments.userId, user.id), eq(sourceDocuments.id, id)))
      .limit(1);
    if (!document) throw notFound("That document");

    // A foreign key alone would let one user file a document under another
    // user's project or employer. Ownership is checked in a read filtered by
    // `user_id`, and a miss is a 404.
    if (body.projectId) {
      const [owned] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.userId, user.id), eq(projects.id, body.projectId)))
        .limit(1);
      if (!owned) throw notFound("That project");
    }
    if (body.employerId) await requireOwnedEmployer(db, user.id, body.employerId);

    if (body.projectId !== undefined) {
      const [newest] = await db
        .select({ versionNo: sourceDocumentVersions.versionNo, status: sourceDocumentVersions.importStatus })
        .from(sourceDocumentVersions)
        .where(
          and(eq(sourceDocumentVersions.userId, user.id), eq(sourceDocumentVersions.sourceDocumentId, id)),
        )
        .orderBy(desc(sourceDocumentVersions.versionNo))
        .limit(1);
      if (newest && isRunning(newest.status)) {
        throw conflict(`Wait for v${newest.versionNo} to finish extracting.`, {
          versionNo: newest.versionNo,
        });
      }
    }

    const now = new Date();
    // The facts are matched through a subselect rather than through ids read
    // first, so a version created between the two cannot be missed.
    const ofThisDocument = and(
      eq(facts.userId, user.id),
      sql`${facts.sourceDocumentVersionId} in (
        select id from source_document_versions
        where source_document_id = ${id} and user_id = ${user.id}
      )`,
    );
    const documentWrite = db
      .update(sourceDocuments)
      .set({
        ...(body.projectId === undefined ? {} : { projectId: body.projectId }),
        ...(body.employerId === undefined ? {} : { employerId: body.employerId }),
        updatedAt: now,
      })
      .where(and(eq(sourceDocuments.userId, user.id), eq(sourceDocuments.id, id)));
    const counted = db
      .select({
        facts: sql<number>`count(*)::int`,
        employerSetByHand: sql<number>`count(*) filter (where ${employerSetByHand})::int`,
      })
      .from(facts)
      .where(ofThisDocument);
    // Where the document is filed once the writes above have run: read in the
    // same batch, so the answer is the state they left.
    const filed = db
      .select({
        projectId: projects.id,
        projectName: projects.name,
        employerId: employers.id,
        employerName,
      })
      .from(sourceDocuments)
      .leftJoin(projects, and(eq(projects.id, sourceDocuments.projectId), eq(projects.userId, user.id)))
      .leftJoin(employers, and(eq(employers.id, sourceDocuments.employerId), eq(employers.userId, user.id)))
      .where(and(eq(sourceDocuments.userId, user.id), eq(sourceDocuments.id, id)));

    // One transaction. A document moved without its facts would be filed under
    // one project and quoted under another, with nothing to say which was meant.
    const [counts, where] =
      body.projectId === undefined
        ? await db.batch([documentWrite, counted, filed]).then(([, n, f]) => [n, f] as const)
        : await db
            .batch([
              documentWrite,
              db.update(facts).set({ projectId: body.projectId, updatedAt: now }).where(ofThisDocument),
              counted,
              filed,
            ])
            .then(([, , n, f]) => [n, f] as const);

    // A document filed elsewhere changes which facts its own stand beside.
    const pools: OverlapPools = new Map();
    await flagRepeats(db, user.id, ofThisDocument, pools);
    await settleRepeats(db, user.id, pools);

    const [row] = where;
    // Counts, never a claim.
    return c.json({
      sourceDocumentId: id,
      project: row?.projectId ? { id: row.projectId, name: row.projectName! } : null,
      employer: row?.employerId ? { id: row.employerId, name: row.employerName! } : null,
      facts: counts[0]?.facts ?? 0,
      employerSetByHand: counts[0]?.employerSetByHand ?? 0,
    });
  });

  /**
   * The source pane. **The only endpoint that returns source content, and it is
   * never used by generation.** Source documents never render, export, or
   * appear in any output.
   */
  api.get("/api/source-documents/:id/versions/:n/text", async (c) => {
    const user = c.get("user");
    const versionNo = Number(pathParam(c, "n"));
    if (!Number.isInteger(versionNo) || versionNo < 1) throw notFound("That version");

    const [version] = await c
      .get("db")
      .select({
        id: sourceDocumentVersions.id,
        text: sourceDocumentVersions.extractedText,
        wordCount: sourceDocumentVersions.wordCount,
        importedAt: sourceDocumentVersions.importedAt,
        filename: sourceDocuments.filename,
        projectId: projects.id,
        projectName: projects.name,
      })
      .from(sourceDocumentVersions)
      .innerJoin(sourceDocuments, eq(sourceDocuments.id, sourceDocumentVersions.sourceDocumentId))
      .leftJoin(projects, and(eq(projects.id, sourceDocuments.projectId), eq(projects.userId, user.id)))
      .where(
        and(
          eq(sourceDocumentVersions.userId, user.id),
          eq(sourceDocumentVersions.sourceDocumentId, pathParam(c, "id")),
          eq(sourceDocumentVersions.versionNo, versionNo),
        ),
      )
      .limit(1);
    if (!version) throw notFound("That document");

    return c.json({
      sourceDocumentVersionId: version.id,
      filename: version.filename,
      // Fact Review's breadcrumb. `null` for a document filed under no project.
      project: version.projectId ? { id: version.projectId, name: version.projectName! } : null,
      wordCount: version.wordCount,
      importedAt: version.importedAt.toISOString(),
      text: version.text,
    });
  });
}

/* ------------------------------------------------------------------ shared */

/**
 * The version is queued; start the next waiting import, which is this one
 * unless another document is being read (`~/pipeline/queue.ts`, #93). One that
 * waits is started when the one before it is done or has failed.
 *
 * Hand the import to the Workflow when the binding exists; otherwise run the
 * same function behind `waitUntil`. Both paths checkpoint to the same rows,
 * which is why the resume guarantee holds either way (`docs/06`, 2026-08-30).
 *
 * Either way the route RETURNS IMMEDIATELY: the review screen opens on upload
 * and the cards appear as extraction progresses, rather than after one long
 * silence.
 */
export async function startImport(deps: ImportStart) {
  const started = await startNextImport(deps.db, deps.userId, launcher(deps));
  if (started || !deps.workflow) return;
  // Best effort: the next poll tries again, and a Workflow API error must not
  // fail the status read or the request whose rows are already saved.
  try {
    await recoverActiveImport(deps.db, deps.userId, deps.workflow);
  } catch (err) {
    // Ids only — never the document, the chunk or the model's response.
    console.error(JSON.stringify({ event: "import_recovery_failed", userId: deps.userId, name: (err as Error)?.name }));
  }
}

function launcher(deps: ImportStart): LaunchImport {
  if (deps.workflow) {
    const workflow = deps.workflow;
    return (versionId) => ensureWorkflow(workflow, deps.userId, versionId);
  }
  const launch: LaunchImport = async (versionId) => {
    const run = runImport({
      db: deps.db,
      model: deps.model,
      userId: deps.userId,
      versionId,
      next: () => startNextImport(deps.db, deps.userId, launch),
    }).catch((err: unknown) => {
      // Ids only — never the document, the chunk or the model's response.
      console.error(JSON.stringify({ event: "import_run_failed", versionId, name: (err as Error)?.name }));
    });
    if (deps.waitUntil) deps.waitUntil(run);
    else await run;
  };
  return launch;
}

interface ImportStart {
  db: Db;
  model: ModelSeam;
  userId: string;
  workflow: Bindings["IMPORT_WORKFLOW"];
  waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * The `error` of an import, on the listing and on the import's own status alike
 * (`docs/07` §2, one shape everywhere). `null` unless the import failed.
 */
function importFailure(
  status: string,
  reason: string | null,
  extracted: number,
  stoppedOnChunk: boolean,
): { code: "no_facts_extracted" | "extraction_failed" | typeof CREDITS_REASON; message: string } | null {
  if (status !== "failed") return null;
  return {
    code: reason === CREDITS_EXHAUSTED_MESSAGE
      ? CREDITS_REASON
      : reason === "No facts could be extracted from this document." && extracted === 0 && !stoppedOnChunk
        ? "no_facts_extracted" : "extraction_failed",
    message: reason ?? "This import could not be completed.",
  };
}

async function requireVersion(db: Db, userId: string, versionId: string) {
  const [version] = await db
    .select({ id: sourceDocumentVersions.id })
    .from(sourceDocumentVersions)
    .where(and(eq(sourceDocumentVersions.userId, userId), eq(sourceDocumentVersions.id, versionId)))
    .limit(1);
  if (!version) throw notFound("That import");
  return version;
}

/**
 * The polling target. Drives the progress bar and the incremental appearance of
 * cards in the fact rail.
 *
 * A failed import is `200` with `status: "failed"`, NOT an HTTP error — the
 * import resource exists and is retained so the author can retry without
 * re-uploading.
 */
export async function importStatus(db: Db, userId: string, versionId: string) {
  // One round trip: this is polled every 1.5 s while an import runs, by Fact
  // Review and, through the overview, by the home screen (issue #58).
  //
  // The columns it answers with, and not the row: the row holds the uploaded
  // file and its extracted text, and reading them on every poll sent the whole
  // document from the database forty times a minute (`docs/06`, 2026-11-04).
  const [[version], [{ extracted } = { extracted: 0 }], [failedChunk]] = await db.batch([
    db
      .select({
        id: sourceDocumentVersions.id,
        sourceDocumentId: sourceDocumentVersions.sourceDocumentId,
        versionNo: sourceDocumentVersions.versionNo,
        importStatus: sourceDocumentVersions.importStatus,
        importError: sourceDocumentVersions.importError,
        chunksTotal: sourceDocumentVersions.chunksTotal,
        chunksDone: sourceDocumentVersions.chunksDone,
        candidatesDiscarded: sourceDocumentVersions.candidatesDiscarded,
        candidatesSuppressed: sourceDocumentVersions.candidatesSuppressed,
        wordCount: sourceDocumentVersions.wordCount,
        changedRegionShare: sourceDocumentVersions.changedRegionShare,
      })
      .from(sourceDocumentVersions)
      .where(and(eq(sourceDocumentVersions.userId, userId), eq(sourceDocumentVersions.id, versionId)))
      .limit(1),
    db
      .select({ extracted: sql<number>`count(*)::int` })
      .from(facts)
      .where(and(eq(facts.userId, userId), eq(facts.sourceDocumentVersionId, versionId))),
    db
      .select({ chunkIndex: importChunks.chunkIndex })
      .from(importChunks)
      .where(
        and(
          eq(importChunks.userId, userId),
          eq(importChunks.sourceDocumentVersionId, versionId),
          eq(importChunks.status, "failed"),
        ),
      )
      .orderBy(asc(importChunks.chunkIndex))
      .limit(1),
  ]);
  if (!version) throw notFound("That import");

  return {
    importId: version.id,
    sourceDocumentId: version.sourceDocumentId,
    versionNo: version.versionNo,
    status: version.importStatus,
    chunksTotal: version.chunksTotal,
    chunksDone: version.chunksDone,
    candidatesExtracted: extracted,
    // A COUNT, never content. The author sees that the guard fired, not what it
    // caught.
    candidatesDiscarded: version.candidatesDiscarded,
    // Repeats of facts already in the record. A count, never which facts.
    candidatesSuppressed: version.candidatesSuppressed,
    wordCount: version.wordCount,
    changedRegionShare: version.changedRegionShare,
    error: importFailure(version.importStatus, version.importError, extracted, Boolean(failedChunk)),
    /** Where a retry resumes. `null` when nothing failed. */
    failedAtChunk: failedChunk?.chunkIndex ?? null,
  };
}

/** The statement that fails this author's lost imports (`~/pipeline/queue.ts`). */
const lostImports = (db: Db, userId: string) =>
  failLostImports(db, userId, new Date(Date.now() - IMPORT_LOST_AFTER_MS), IMPORT_STOPPED);

/** Logs what was failed, ids only, and lets the next waiting import start. */
async function afterLostImports(c: Context<AppEnv>, lost: { id: string }[]): Promise<void> {
  for (const { id } of lost) console.error(JSON.stringify({ event: "import_lost", versionId: id }));
  await startImport(importStart(c));
}

/**
 * Every read that reports whether an import is running asks this first: a
 * version left `extracting` by a run that is gone is failed, as the run would
 * have failed it, and the one queued behind it starts. Without it a lost run
 * read as running for ever, and every screen that polls one polled for as long
 * as a tab stayed open (`docs/06`, 2026-11-04).
 */
export async function settleLostImports(c: Context<AppEnv>): Promise<void> {
  const lost = await lostImports(c.get("db"), c.get("user").id);
  if (lost.length > 0) await afterLostImports(c, lost);
}

export function importStart(c: Context<AppEnv>): ImportStart {
  return {
    db: c.get("db"),
    model: c.get("model"),
    userId: c.get("user").id,
    workflow: c.env.IMPORT_WORKFLOW,
    waitUntil: (promise) => c.executionCtx.waitUntil(promise),
  };
}

/**
 * The version's text or chunk plan is not settled yet. Stated once, because the
 * summary asks the same question in SQL and the two must not drift.
 */
const RUNNING_STATUSES = ["queued", "extracting"] as const;
const isRunning = (status: (typeof sourceDocumentVersions.$inferSelect)["importStatus"]) =>
  (RUNNING_STATUSES as readonly string[]).includes(status);

function stringOrNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** Kept exported so the render routes can reuse the same 409 shape. */
export const alreadyDecided = () =>
  new ApiError("conflict", "That has already been decided.");
