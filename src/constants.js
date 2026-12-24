export const SUPPORTED_PLATFORMS = [
  'x',
  'linkedin',
  'facebook',
  'instagram',
  'tiktok',
  'youtube',
  'pinterest',
  'reddit',
  'threads',
  'bluesky',
  'website',
];

export const PLATFORM_META = {
  x: { label: 'X (Twitter)', color: '#0F172A', badge: 'bg-slate-900 text-white', aspectRatio: '16:9', type: 'social' },
  linkedin: { label: 'LinkedIn', color: '#0A66C2', badge: 'bg-sky-700 text-white', aspectRatio: '16:9', type: 'social' },
  facebook: { label: 'Facebook', color: '#1877F2', badge: 'bg-blue-600 text-white', aspectRatio: '1:1', type: 'social' },
  instagram: { label: 'Instagram', color: '#E1306C', badge: 'bg-pink-600 text-white', aspectRatio: '1:1', type: 'social' },
  tiktok: { label: 'TikTok', color: '#111827', badge: 'bg-zinc-900 text-white', aspectRatio: '9:16', type: 'social' },
  youtube: { label: 'YouTube', color: '#FF0000', badge: 'bg-red-600 text-white', aspectRatio: '16:9', type: 'social' },
  pinterest: { label: 'Pinterest', color: '#E60023', badge: 'bg-rose-600 text-white', aspectRatio: '9:16', type: 'social' },
  reddit: { label: 'Reddit', color: '#FF4500', badge: 'bg-orange-600 text-white', aspectRatio: '16:9', type: 'social' },
  threads: { label: 'Threads', color: '#18181B', badge: 'bg-neutral-900 text-white', aspectRatio: '1:1', type: 'social' },
  bluesky: { label: 'Bluesky', color: '#0085FF', badge: 'bg-sky-500 text-white', aspectRatio: '16:9', type: 'social' },
  website: { label: 'Website / Blog CMS', color: '#10B981', badge: 'bg-emerald-600 text-white', aspectRatio: '16:9', type: 'cms' },
};

export const CAMPAIGN_STATUS = {
  DRAFT: 'draft',
  PENDING_APPROVAL: 'pending_approval',
  SCHEDULED: 'scheduled',
  PUBLISHED: 'published',
  PARTIALLY_PUBLISHED: 'partially_published',
  REJECTED: 'rejected',
  FAILED: 'failed',
};

export const JOB_STATUS = {
  PENDING_APPROVAL: 'pending_approval',
  SCHEDULED: 'scheduled',
  PUBLISHING: 'publishing',
  PUBLISHED: 'published',
  FAILED: 'failed',
  REJECTED: 'rejected',
};

export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Closed'];

