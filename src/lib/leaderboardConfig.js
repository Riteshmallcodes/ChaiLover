// Global leaderboard ka GitHub jugaad — config sirf yahan hai.
//
// Server ki jagah ek ALAG data repo hai: Riteshmallcodes/ChaiLover-data
//   - Padhna: uski main branch wali saaf leaderboard.json (koi token nahi)
//   - Likhna: scores branch par apni ek file scores/<uuid>.json, ek
//     seemit token se. Ek GitHub Action un files ko saaf karke
//     leaderboard.json banata hai, isliye score dikhne me kuch minute
//     lag sakte hain.
//
// TOKEN PAWAN KO KHUD DALNA HAI (chat me kabhi mat bhejna):
//   GitHub -> Settings -> Developer settings -> Fine-grained personal
//   access tokens -> Generate new token
//     - Repository access: Only select repositories -> ChaiLover-data
//       (SIRF ye repo; ChaiLover website wala repo bilkul nahi)
//     - Permissions: Contents -> Read and write (bas itna hi)
//     - Expiry: jo theek lage (khatam ho to naya bana kar yahan badal do)
//   Phir token ko GitHub web par is file me GITHUB_DATA_TOKEN ki jagah
//   paste karke commit kar do.
//
// CHE-TAAVNI: ye token website me public dikhega — jo bhi site kholega
// use dekh sakega. Suraksha yahi hai ki token sirf ChaiLover-data repo
// tak seemit hai: website ka code, dusre repo, account — kuch nahi
// chhu sakta. Kabhi gadbad ho to GitHub settings me token delete karke
// naya bana lo, purana turant bekaar ho jayega.
//
// Jab tak token khaali hai, likhna band rehta hai; padhna aur doston
// wala share-link board chalta rehta hai.
export const GITHUB_DATA_OWNER = 'Riteshmallcodes';
export const GITHUB_DATA_REPO = 'ChaiLover-data';
export const GITHUB_DATA_TOKEN = '';

export function isGlobalLeaderboardConfigured() {
  // Padhna hamesha chalu hai (public raw file). Token sirf likhne ke liye.
  return Boolean(GITHUB_DATA_OWNER && GITHUB_DATA_REPO);
}

export function isScoreWritingConfigured() {
  return GITHUB_DATA_TOKEN.trim().length > 20;
}
