import { z } from 'zod';
import { VILLA_SLUGS } from './content';

/**
 * Shared by the inquiry form (client) and the API route (server) so both sides
 * validate identical shapes. `villa` is a slug id, never a display name.
 */
export const inquirySchema = z.object({
  name: z.string().trim().min(2, 'Please share your full name.').max(80),
  email: z.string().trim().email('Enter a valid email address.'),
  arrival: z.string().trim().max(40, 'Use a short date, for example 2027-02 or March.'),
  guests: z
    .number({ invalid_type_error: 'Choose a party size.' })
    .int('Choose a whole number of guests.')
    .min(1, 'At least one guest is required.')
    .max(12, 'For parties above twelve, please write to our reservations team.'),
  villa: z.union([z.enum(VILLA_SLUGS), z.literal('')]),
  message: z.string().trim().max(1200, 'Please keep this under 1200 characters.'),
});

export type InquiryValues = z.infer<typeof inquirySchema>;
export type InquiryInput = z.input<typeof inquirySchema>;

export const EMPTY_INQUIRY: InquiryInput = {
  name: '',
  email: '',
  arrival: '',
  guests: 2,
  villa: '',
  message: '',
};
