// Site settings. Edit this file after you fork the project (see docs/DEPLOY.md).
export default {
  // Microsoft sign-in, used only to check that the player owns Minecraft: Java Edition.
  // 1) Register an app in Microsoft Entra (Azure) as a "Single-page application" with the redirect URI
  //    <your site>/auth.html, 2) ask Mojang to allow it: https://aka.ms/mce-reviewappid
  // Until both are done, players can only play as guests (demo).
  microsoftClientId: '',

  // Your copy of proxy/worker.js (Cloudflare Workers, free plan). It only relays the three
  // Minecraft account requests that browsers are not allowed to make directly.
  authProxyUrl: '',

  // Guests without an account: Mojang's own demo mode (versions 1.3+, the game's --demo flag);
  // versions without it get a timed demo, as in Browsercraft.
  allowDemo: true,
  demoMinutes: 3,

  // How long a confirmed purchase is remembered on this device before asking to sign in again.
  ownershipValidDays: 30,

  // CheerpJ runtime (free for non-commercial open-source projects with the "Built with CheerpJ" credit).
  cheerpjLoader: 'https://cjrtnc.leaningtech.com/5.0/loader.js',
};
