# Feuille de route — Documenthèque

Ne jamais publier sans l'accord du propriétaire.

Fait (phase 1) : connexion administrateur, création du compte du propriétaire puis fermeture des inscriptions, mot de passe oublié, tableau de bord protégé, formulaires inactifs tant que la page n'est pas prête, libellés des filtres du catalogue ; compte du propriétaire créé et confirmé (inscriptions fermées).

Fait (phase 2) : rubrique Documents de l'espace administrateur (ajout, modification, suppression, PDF, couverture, prix, publication).

Fait (à vérifier dans le navigateur) : rubrique Commandes (liste, preuves, validation / refus, liens), page de téléchargement, bouton « Commander » retiré tant qu'aucun PDF n'est associé (refus côté serveur aussi), commande marquée « livrée » au premier téléchargement.

À faire :
3. Vérifier dans le navigateur : commande complète, preuve, validation, téléchargement ; puis supprimer le document de test « TEST-VERIF-8d18e0ae37 » (brouillon) créé pour la vérification.
4. Pages Clients, Catégories et Coordonnées (la logique est écrite dans `src/lib/admin-settings.ts`, les pages manquent).
5. Partage social : le bouton est écrit (`src/components/share-button.tsx`) ; le placer sur l'accueil, le catalogue et la fiche document, puis le vérifier.
6. `vite.config.ts` : le réglage `nitro.cloudflare.wrangler` ajouté par le propriétaire provoque une erreur de contrôle du code ; décider avec lui s'il faut le garder.
7. Avant publication : analyse de sécurité, rappel des limites du plan gratuit. Ne jamais publier sans accord.