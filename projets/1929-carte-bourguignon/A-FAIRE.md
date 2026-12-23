# À faire

## Compléter `data/regions.json` à partir de la carte en haute résolution

### Pourquoi
L'outil `plats_par_region` (étape 6) ne connaît aujourd'hui que 4 provinces : Bourgogne, Lyonnais, Normandie et Guyenne, et seulement quelques mentions pour chacune. Elles ont été lues sur `public/carte-1929.png`, une image de 998 px de large où la plupart des noms sont illisibles. Pour les autres provinces, le chatbot répond qu'il n'a pas le détail de la carte.

Aucune transcription en texte de la carte n'existe en ligne (recherche faite le 23/12/2026). Il faut donc la transcrire depuis un scan de bonne qualité.

### Source
- Carte originale de 1929 numérisée par la BnF (117 × 97 cm) : https://gallica.bnf.fr/ark:/12148/btv1b52504043q
- Notice du catalogue : https://catalogue.bnf.fr/ark:/12148/cb407407860
- Attention : il existe une version de 1932 (« carte gastronomique et viticole ») aux légendes modifiées. N'utiliser que celle de 1929.

### Étapes
1. Ouvrir la carte sur Gallica et télécharger l'image dans la meilleure résolution proposée. À défaut, faire des captures d'écran zoomées, une par province.
2. Ranger les images **hors de `public/`**, par exemple dans `claude design/carte-hd/`, pour qu'elles ne soient pas servies par le site.
3. Demander à Claude de transcrire les provinces à partir de ces images (« transcris les provinces de la carte HD dans regions.json »).
4. Relire quelques provinces sur la carte pour vérifier la transcription.
5. Lancer l'éval pour vérifier que rien ne régresse :
   ```powershell
   npm.cmd run eval -- --variant v6-carte-complete --reps 3
   ```
6. Supprimer de `data/regions.json` la phrase « Transcription partielle » si toutes les provinces sont faites.

### Format attendu
Une entrée par province, sur le modèle des 4 existantes :

```json
{
  "province": "Bourgogne",
  "regions_actuelles": ["Bourgogne-Franche-Comté"],
  "pays": ["Morvan", "Charolais"],
  "villes": ["Dijon"],
  "mentions": ["la gougère", "la pochouse"]
}
```

- `province` : le nom tel qu'il est écrit sur la carte. Il alimente automatiquement la liste `enum` de l'outil, donc aucun code à modifier.
- Les vins sont signalés sur la carte par des couleurs (rouge, jaune, rouge et jaune, vert pour la bière : voir la légende). On peut l'indiquer dans la mention, par exemple « les vins (Côte-d'Or, rouges) ».

### Droits
Les conditions de réutilisation de Gallica n'ont pas été vérifiées. En général, la BnF autorise la réutilisation non commerciale si l'on cite « Source gallica.bnf.fr / BnF ». Transcrire une liste de plats ne pose pas de problème pour ce projet personnel. Pour publier l'image, vérifier les conditions générales d'utilisation de Gallica.

### Pour compléter (facultatif)
Des articles citent des spécialités de la carte pour certaines régions :
- Bretagne : https://france3-regions.franceinfo.fr/bretagne/carte-quelle-specialite-culinaire-votre-commune-1929-1173095.html
- Franche-Comté : https://france3-regions.franceinfo.fr/bourgogne-franche-comte/jura/haut-jura/franche-comte-carte-specialites-gastronomiques-1929-1174945.html
- Étude de J.-R. Pitte, avec des extraits agrandis (Gascogne-Béarn, Île-de-France) : https://preo.ube.fr/territoiresduvin/index.php?id=2411
