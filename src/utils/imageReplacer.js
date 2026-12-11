const IMAGE_REPLACEMENTS = {
  "research donations": "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400&h=300&fit=crop",
  "medical donations": "https://images.unsplash.com/photo-1584515933487-779824d29309?w=400&h=300&fit=crop",
  "put vincent namatjira's work in times square": "https://images.unsplash.com/photo-1518391846015-55a9cc003b25?w=400&h=300&fit=crop",
  "educational donations": "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=300&fit=crop",
  "education donations": "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=300&fit=crop",
  "crisis donation for food": "https://images.unsplash.com/photo-1593113646773-028c64a8f1b8?w=400&h=300&fit=crop",
  "wizpr ring: future of voice interaction with ai": "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=400&h=300&fit=crop",
  "wizpr ring": "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=400&h=300&fit=crop",
  "ozlo sleepbuds: the next-generation sleepbuds": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&h=300&fit=crop",
  "ozlo sleepbuds": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&h=300&fit=crop",
  "fair": "https://images.unsplash.com/photo-1511578314322-379afb476865?w=400&h=300&fit=crop",
};

const normalize = (t) => (t ? t.toLowerCase().trim() : "");

export const getReplacementImage = (title, original) => {
  if (!title) return original;
  const n = normalize(title);
  if (IMAGE_REPLACEMENTS[n]) return IMAGE_REPLACEMENTS[n];
  const np = n.replace(/[.,!?;:]$/g, "");
  if (IMAGE_REPLACEMENTS[np]) return IMAGE_REPLACEMENTS[np];
  for (const [key, img] of Object.entries(IMAGE_REPLACEMENTS)) {
    if (n.includes(key) || key.includes(n)) return img;
  }
   return original;
};

export const applyCampaignImageReplacement = (campaign) =>
  campaign ? { ...campaign, image: getReplacementImage(campaign.title, campaign.image) } : campaign;

export const applyCampaignImageReplacements = (campaigns) =>
  Array.isArray(campaigns) ? campaigns.map(applyCampaignImageReplacement) : [];
