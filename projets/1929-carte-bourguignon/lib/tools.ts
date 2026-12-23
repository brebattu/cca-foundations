import type Anthropic from "@anthropic-ai/sdk";
import carte from "@/data/regions.json";

// Outils mis à disposition de Claude. Claude ne les exécute jamais : il renvoie un
// bloc `tool_use` (nom + arguments), ce module exécute la fonction côté serveur,
// et le résultat repart vers Claude dans un bloc `tool_result`.

const PROVINCES = carte.provinces.map((p) => p.province);

export const PLATS_PAR_REGION: Anthropic.Tool = {
  name: "plats_par_region",
  description:
    "Renvoie ce que la Carte gastronomique de la France de 1929 (A. Bourguignon) indique pour une " +
    "ancienne province : ses pays, ses villes, et les plats, produits et vins qui y sont inscrits. " +
    "Utilise cet outil quand l'utilisateur demande ce que montre ou cite la carte de 1929 pour une " +
    "province, ou quand tu veux t'appuyer sur la carte pour présenter une province disponible. " +
    "Ne l'utilise pas pour une question de cuisine générale, une recette ou un accord mets-vin : " +
    "tes connaissances suffisent. La transcription est partielle : seules certaines provinces sont " +
    "disponibles et la carte cite davantage de spécialités que celles renvoyées.",
  input_schema: {
    type: "object",
    properties: {
      province: {
        type: "string",
        enum: PROVINCES,
        description:
          "Nom de l'ancienne province tel qu'il figure sur la carte. Pour une région actuelle, " +
          "choisis la province correspondante (par exemple Guyenne pour le Périgord ou le Quercy).",
      },
    },
    required: ["province"],
  },
};

export const TOOLS: Anthropic.Tool[] = [PLATS_PAR_REGION];

/** Libellé affiché dans le navigateur pendant l'exécution d'un outil. */
export const TOOL_STATUS: Record<string, string> = {
  plats_par_region: "Le chef consulte la carte de 1929…",
};

class ToolInputError extends Error {}

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

function platsParRegion(input: unknown) {
  // Claude peut envoyer un argument inattendu : on valide avant d'exécuter.
  const province = (input as { province?: unknown } | null)?.province;
  if (typeof province !== "string") {
    throw new ToolInputError("Paramètre « province » manquant ou invalide.");
  }
  const fiche = carte.provinces.find((p) => normalize(p.province) === normalize(province));
  if (!fiche) {
    // Message utile : Claude le lit et peut réessayer avec une valeur valide.
    throw new ToolInputError(
      `Province « ${province} » absente de la transcription. Provinces disponibles : ${PROVINCES.join(", ")}.`,
    );
  }
  return { source: carte.source, avertissement: carte.avertissement, ...fiche };
}

/**
 * Exécute un bloc tool_use et renvoie le tool_result correspondant (relié par tool_use_id).
 * Une erreur ne fait pas planter la requête : elle devient un tool_result avec is_error,
 * que Claude lit pour corriger son appel ou répondre sans l'outil.
 */
export function runTool(block: Anthropic.ToolUseBlock): Anthropic.ToolResultBlockParam {
  try {
    let output: unknown;
    if (block.name === "plats_par_region") output = platsParRegion(block.input);
    else throw new ToolInputError(`Outil inconnu : ${block.name}.`);

    return { type: "tool_result", tool_use_id: block.id, content: JSON.stringify(output) };
  } catch (error) {
    if (!(error instanceof ToolInputError)) console.error("Erreur d'outil", block.name, error);
    return {
      type: "tool_result",
      tool_use_id: block.id,
      content: error instanceof ToolInputError ? error.message : "Erreur interne de l'outil.",
      is_error: true,
    };
  }
}
