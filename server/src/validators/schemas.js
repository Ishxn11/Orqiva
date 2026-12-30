import { z } from "zod";

const bigIntId = z
    .union([z.string(), z.number()])
    .transform((val) => String(val).trim())
    .refine((val) => /^[1-9]\d*$/.test(val), {
        message: "Must be a valid positive numeric ID."
    });

const emailField = z
    .string({ error: "Email is required." })
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(255, "Email must be at most 255 characters.");

// --- Auth Schemas ---
export const registerSchema = z.object({
    name: z
        .string({ error: "Name is required." })
        .trim()
        .min(1, "Name is required.")
        .max(100, "Name must be at most 100 characters."),
    email: emailField,
    password: z
        .string({ error: "Password is required." })
        .min(6, "Password must be at least 6 characters.")
        .max(128, "Password must be at most 128 characters.")
});

export const loginSchema = z.object({
    email: emailField,
    password: z
        .string({ error: "Password is required." })
        .min(1, "Password is required.")
        .max(128, "Password must be at most 128 characters.")
});

export const updateProfileSchema = z.object({
    name: z
        .string({ error: "Name is required." })
        .trim()
        .min(1, "Name cannot be empty.")
        .max(100, "Name must be at most 100 characters.")
});

export const changePasswordSchema = z.object({
    currentPassword: z
        .string({ error: "Current password is required." })
        .min(1, "Current password is required.")
        .max(128),
    newPassword: z
        .string({ error: "New password is required." })
        .min(6, "New password must be at least 6 characters.")
        .max(128, "New password must be at most 128 characters.")
});

export const deleteAccountSchema = z.object({
    password: z
        .string({ error: "Password is required to delete your account." })
        .min(1, "Password is required to delete your account.")
        .max(128)
});

export const forgotPasswordSchema = z.object({
    email: emailField
});

export const resetPasswordSchema = z.object({
    token: z
        .string({ error: "Reset token is required." })
        .trim()
        .regex(/^[0-9a-f]{64}$/i, "Invalid or malformed reset token."),
    newPassword: z
        .string({ error: "New password is required." })
        .min(8, "Password must be at least 8 characters.")
        .max(128, "Password must be at most 128 characters.")
});

// --- Workspace Schemas ---
export const workspaceIdParamSchema = z.object({
    workspaceId: bigIntId
});

export const workspaceMemberParamsSchema = z.object({
    workspaceId: bigIntId,
    userId: bigIntId
});

export const workspaceNameBodySchema = z
    .object({
        workspace_name: z
            .string()
            .trim()
            .min(1, "Workspace name is required.")
            .max(100, "Workspace name must be at most 100 characters.")
            .optional(),
        name: z
            .string()
            .trim()
            .min(1, "Workspace name is required.")
            .max(100, "Workspace name must be at most 100 characters.")
            .optional()
    })
    .refine((data) => Boolean(data.workspace_name || data.name), {
        message: "Workspace name is required."
    });

export const addWorkspaceMemberBodySchema = z.object({
    email: emailField,
    role: z.enum(["admin", "member"]).default("member")
});

export const updateMemberRoleBodySchema = z.object({
    role: z.enum(["admin", "member"], {
        error: "Role must be either 'admin' or 'member'."
    })
});

// --- Integration Schemas ---
export const idParamSchema = z.object({
    id: bigIntId
});

export const listIntegrationsQuerySchema = z.object({
    workspaceId: bigIntId
});

export const createIntegrationBodySchema = z.object({
    workspace_id: bigIntId,
    provider: z
        .string({ error: "Provider is required." })
        .trim()
        .toLowerCase()
        .min(1, "Provider is required.")
        .max(50, "Provider name is too long."),
    name: z
        .string()
        .trim()
        .min(1, "Integration name cannot be empty.")
        .max(120, "Integration name must be at most 120 characters.")
        .optional(),
    credentials: z.record(z.string(), z.unknown(), {
        error: "Credentials must be a valid object."
    })
});

export const updateIntegrationBodySchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(1, "Integration name cannot be empty.")
            .max(120, "Integration name must be at most 120 characters.")
            .optional(),
        provider: z
            .string()
            .trim()
            .toLowerCase()
            .min(1)
            .max(50)
            .optional(),
        credentials: z.record(z.string(), z.unknown()).optional()
    })
    .refine(
        (data) =>
            data.name !== undefined ||
            data.provider !== undefined ||
            data.credentials !== undefined,
        {
            message: "Provide at least a new name, provider, or updated credentials."
        }
    );
