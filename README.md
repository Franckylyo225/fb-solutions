# FB Solutions — Website

Site vitrine de **FB Solutions**, fournisseur de matières premières, pièces détachées et support technique pour l'industrie agroalimentaire en Afrique Centrale.

## Stack

- Pages HTML / CSS / JS sans framework, police [Outfit](https://fonts.google.com/specimen/Outfit)
- Fonctions Vercel (`api/`), base Postgres, envoi des mails par SMTP
- Version française dans `fr/`

## Structure

- `*.html`, `fr/*.html` : pages du site
- `api/_templates/blog.*.html` : gabarits du blog (liste et articles), remplis depuis la base
- `api/` : formulaires, blog, témoignages, images ; `api/admin/` : dashboard
- `admin.html`, `js/admin.js`, `css/admin.css` : dashboard, sur `/admin`
- `scripts/` : serveur local et préparation de la base

Une modification du menu ou du footer doit aussi être faite dans les deux gabarits du blog.

## Travailler en local

```
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:8080 avec une base locale. Dashboard : `admin@local.test` / `local-seulement`.

## Mise en ligne

1. Créer une base Postgres et renseigner dans Vercel les variables de `.env.example`.
2. Préparer la base et créer le compte : `node --env-file=.env.local scripts/setup.mjs email@exemple.com`. Le mot de passe provisoire s'affiche ; la même commande sert en cas d'oubli.
3. Pousser sur `main` : Vercel déploie.

## Sections

1. **Hero** — Slider 2 slides avec auto-rotation (6s)
2. **About** — Présentation + stats (10+ ans, 5+ pays, 30+ clients, 24/7)
3. **Products** — Grille 6 catégories + pièces détachées
4. **Services** — 4 étapes (Sourcing → Production start-up)
5. **Why us** — Bento grid dark
6. **Testimonial** — Carrousel géré depuis le dashboard
7. **Contact** — Formulaire de devis + coordonnées

## Contact

**FB Solutions**  
1420, Rue du Commandant Fuller, Akwa, Douala, Cameroun  
+237 6 78 06 78 48  
info@f-bsolutions.com

---

Designed by **New Wave Conception**
