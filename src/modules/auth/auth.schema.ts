import { z } from 'zod'

// Reusable password rule — Supabase enforces min 6 chars by default;
// we raise the bar to 8 on our side.
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password cannot exceed 72 characters') // bcrypt hard limit

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
})

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const refreshSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  // Frontend provides the URL where the reset link should redirect
  redirect_to: z.string().url('redirect_to must be a valid URL').optional(),
})

export const resetPasswordSchema = z.object({
  password: passwordSchema,
})

export const updateMeSchema = z
  .object({
    email: z.string().email('Invalid email address').optional(),
    user_metadata: z.record(z.unknown()).optional(),
  })
  .refine((d) => d.email !== undefined || d.user_metadata !== undefined, {
    message: 'At least one field (email or user_metadata) is required',
  })

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RefreshInput = z.infer<typeof refreshSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type UpdateMeInput = z.infer<typeof updateMeSchema>
