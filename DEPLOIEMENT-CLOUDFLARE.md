# Déploiement gratuit de Documenthèque

Le projet utilise TanStack Start avec le preset Cloudflare de Nitro. Le déploiement cible donc **Cloudflare Workers**, et non Cloudflare Pages en mode site statique.

## Préparation unique du compte Cloudflare

1. Créer un compte Cloudflare gratuit.
2. Dans le tableau de bord, relever l'Account ID.
3. Créer un API Token limité à la permission de déploiement Workers (Workers Scripts: Edit) et aux ressources du compte concerné.
4. Dans GitHub, ouvrir Settings > Secrets and variables > Actions et ajouter :
   - CLOUDFLARE_API_TOKEN
   - CLOUDFLARE_ACCOUNT_ID

Ne jamais enregistrer le jeton dans le code, un fichier du dépôt ou une conversation.

## Lancer le déploiement

Après fusion de la branche de préparation dans main et vérification du build :
1. Ouvrir l'onglet Actions du dépôt.
2. Choisir « Déployer Documenthèque sur Cloudflare Workers ».
3. Cliquer sur Run workflow.

Le workflow de déploiement est volontairement manuel : aucun déploiement public ne se déclenche avant que le propriétaire ait configuré les secrets et lancé l'action.

## Coût

Cloudflare propose une offre Workers Free avec des quotas. Vérifier les limites et conditions affichées dans le compte avant activation. Ne pas activer une option payante ni ajouter de moyen de paiement sans décision explicite du propriétaire.
