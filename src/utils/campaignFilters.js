export const EXCLUDED_CAMPAIGNS = [];
 
export const filterExcludedCampaigns = (campaigns) => {
  if (!Array.isArray(campaigns)) return [];
  return campaigns.filter((campaign) => {
    if (!campaign || campaign.owner === "0x0000000000000000000000000000000000000000") return false;
    if (!campaign.title) return true;
    const normalized = campaign.title.toLowerCase().trim();
    return !EXCLUDED_CAMPAIGNS.some(
      (ex) => normalized === ex || normalized.includes(ex) || ex.includes(normalized)
    );
  });
};
