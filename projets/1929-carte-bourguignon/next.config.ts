import type { NextConfig } from "next";

// Pas de `output: 'export'` : l'export statique supprimerait le serveur Next,
// donc le Route Handler /api/chat qui détient la clé API.
const nextConfig: NextConfig = {};

export default nextConfig;
