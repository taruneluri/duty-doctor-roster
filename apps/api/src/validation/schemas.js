import { z } from "zod";

export const yearMonthParamsSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12)
});

export const idParamSchema = z.object({
  id: z.string().uuid()
});

export const rosterIdParamSchema = z.object({
  rosterId: z.string().uuid()
});

export const assignmentIdParamSchema = z.object({
  assignmentId: z.string().uuid()
});

export const dayShiftIdParamSchema = z.object({
  id: z.string().uuid()
});

export const dateParamSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

export const generateRosterSchema = z.object({
  preserveManualOverrides: z.boolean().default(true),
  replaceGeneratedAssignments: z.boolean().default(true),
  clearManualOverrides: z.boolean().default(false)
});

export const leaveCreateSchema = z.object({
  doctorId: z.string().uuid(),
  leaveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(500).optional().nullable()
});

export const leavePatchSchema = z.object({
  doctorId: z.string().uuid().optional(),
  leaveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().trim().max(500).optional().nullable(),
  status: z.enum(["approved", "cancelled"]).optional()
});

export const assignmentCreateSchema = z.object({
  rosterId: z.string().uuid(),
  rosterDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shiftTypeId: z.string().uuid(),
  doctorId: z.string().uuid(),
  overrideNote: z.string().trim().max(1000).optional().nullable(),
  allowExceptionalOverride: z.boolean().default(false)
});

export const assignmentPatchSchema = z.object({
  doctorId: z.string().uuid().optional(),
  overrideNote: z.string().trim().max(1000).optional().nullable(),
  allowExceptionalOverride: z.boolean().default(false)
});

export const assignmentValidateSchema = assignmentCreateSchema.omit({
  allowExceptionalOverride: true
}).extend({
  assignmentId: z.string().uuid().optional()
});

export const dayShiftPatchSchema = z.object({
  isActive: z.boolean(),
  inactiveReason: z.string().trim().max(500).optional().nullable(),
  updatedBy: z.string().trim().max(120).optional()
});
