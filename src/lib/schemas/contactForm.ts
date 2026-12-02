import { z } from "zod";

export const contactFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .regex(/^[\p{L}\s'-]+$/u, "Name contains invalid characters"),

  email: z.string().email("Invalid email address").toLowerCase().trim(),

  phone: z
    .string()
    .regex(/^[\d\s+()-]*$/, "Invalid phone number")
    .max(20, "Phone number is too long")
    .optional()
    .or(z.literal("")),

  businessName: z
    .string()
    .max(200, "Business name is too long")
    .optional()
    .or(z.literal("")),

  industry: z
    .string()
    .max(100, "Industry is too long")
    .optional()
    .or(z.literal("")),

  project: z
    .string()
    .max(200, "Project description is too long")
    .optional()
    .or(z.literal("")),

  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(1000, "Message is too long")
    .trim(),
});

export type ContactFormData = z.infer<typeof contactFormSchema>;
