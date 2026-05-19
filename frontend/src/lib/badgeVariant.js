export const badgeVariant = (label) => {
  const normalized = label.toLowerCase();
  if (normalized.includes('high') || normalized.includes('reject') || normalized.includes('archived') || normalized.includes('secret')) return 'red';
  if (normalized.includes('pending') || normalized.includes('override') || normalized.includes('medium')) return 'orange';
  if (normalized.includes('active') || normalized.includes('approved') || normalized.includes('production') || normalized.includes('in use') || normalized.includes('success')) return 'green';
  if (normalized.includes('template') || normalized.includes('shared')) return 'blue';
  if (normalized.includes('environment')) return 'purple';
  if (normalized.includes('site')) return 'indigo';
  return 'neutral';
};
