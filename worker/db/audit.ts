/**
 * Audit columns for a write to a finance table. Spread into every insert and
 * update: the audit triggers take the author from `updated_by` and abort an
 * update that leaves `updated_at` unchanged.
 */
export const authoredBy = (userId: number) => ({ updatedBy: userId, updatedAt: new Date() });

/** Soft delete; finance tables reject hard deletes. */
export const deletedBy = (userId: number) => ({ ...authoredBy(userId), deletedAt: new Date() });
