export type UserRole = 'pending' | 'operator' | 'admin';

export type RecipientRole = 'Peserta Pelatihan' | 'Murid' | 'Pengisi Pelatihan';

export type EmailStatus = 'belum_dikirim' | 'terkirim' | 'gagal';

export type CertificateStatus = 'terbit' | 'dibatalkan';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecipientEntry {
  id: string;
  name: string;
  email: string;
  role?: RecipientRole;
}

export interface TemplatePreset {
  id: string;
  label: string;
  category: string;
  primaryColor: string;
  accentColor: string;
  inkColor: string;
  defaultTitle: string;
  defaultCitation: string;
}

export interface GroundingReference {
  title: string;
  uri: string;
}

export interface CertificateDraft {
  certificateNumber: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: RecipientRole;
  activityType: string;
  certificateTitle: string;
  principalName: string;
  eventDate: string;
  templateId: string;
  templateLabel: string;
  customBgUrl: string;
  primaryColor: string;
  accentColor: string;
  citationText: string;
  includeStamp: boolean;
}

export interface CertificateRecord {
  id: string;
  certificateNumber: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: RecipientRole;
  activityType: string;
  certificateTitle: string;
  principalName: string;
  eventDate: string;
  templateId: string;
  templateLabel: string;
  citationText: string;
  emailStatus: EmailStatus;
  emailSentAt: string;
  batchId: string;
  issuedByUid: string;
  issuedByName: string;
  status: CertificateStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GenerationBatch {
  id: string;
  title: string;
  activityType: string;
  recipientRole: RecipientRole;
  totalCount: number;
  sentCount: number;
  issuedByUid: string;
  issuedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
