/* French / English switch. English text is the key; French translations below.
   - Static and rendered text nodes are translated automatically (MutationObserver).
   - Text with numbers/names goes through t("... {n} ...", {n}).
   - Job/mission content (titles, descriptions, company names) is never translated:
     mark containers with data-noi18n. */
(() => {
  "use strict";
  const FR = {
    // header / nav
    "Loading…": "Chargement…", "Jobs": "Offres", "Missions": "Missions", "Tracker": "Suivi",
    "Countries": "Pays", "Profile": "Profil", "Toggle light / dark": "Clair / sombre", "Toggle theme": "Changer de thème",
    "Switch language": "Changer de langue",
    // jobs toolbar
    "Search title, company, skill…": "Rechercher un poste, une entreprise, une compétence…",
    "✅ Can hire me": "✅ Peuvent m'embaucher", "+ ⚠️ Unclear": "+ ⚠️ Pas clair", "All": "Tout",
    "🎓 Experience": "🎓 Expérience", "Any": "Tout", "🌱 Junior-friendly": "🌱 Junior OK", "Within reach": "À ma portée",
    "≤ 3 yrs": "≤ 3 ans", "≤ 5 yrs": "≤ 5 ans", "Sort": "Trier", "Best match": "Meilleure correspondance", "Newest": "Plus récentes",
    "Posted": "Publiée", "Any time": "Toute date", "2 days": "2 jours", "7 days": "7 jours", "14 days": "14 jours",
    "More filters": "Plus de filtres", "Source": "Source", "Min match": "Score min.", "Hide tracked": "Masquer celles suivies",
    "New only": "Nouvelles seulement", "🧳 Include jobs where I'd have to move": "🧳 Inclure les offres où je devrais déménager",
    // missions
    "First freelance income, fast": "Premiers revenus en freelance, vite",
    "How to get paid legally (free micro-entreprise), what small packages to offer, and how to win your first clients.":
      "Être payé légalement (micro-entreprise gratuite), quelles petites offres proposer, et comment décrocher vos premiers clients.",
    "Search missions: wordpress, serveur, docker…": "Rechercher : wordpress, serveur, docker…",
    "🛠 Infra & cloud": "🛠 Infra & cloud", "🌐 Websites": "🌐 Sites web", "🕒 Posted": "🕒 Publiée", "24 h": "24 h",
    "3 days": "3 jours", "Platform": "Plateforme", "⚡ quick wins": "⚡ missions rapides", "🛠 infra & cloud": "🛠 infra & cloud",
    "🌐 websites": "🌐 sites web", "⚡ Quick win": "⚡ Rapide", "🌐 Website": "🌐 Site web", "💼 Mission": "💼 Mission",
    "No missions yet": "Pas encore de missions", "They appear after the next fetch (every 6 hours).": "Elles apparaîtront après la prochaine recherche (toutes les 6 heures).",
    "Try “All”, a longer “Posted” range, or clear the tiles above.": "Essayez « Tout », une période plus longue, ou désélectionnez les tuiles ci-dessus.",
    // jobs tiles / empties
    "🧳 if you move": "🧳 si vous déménagez", "✨ new for you": "✨ nouvelles pour vous",
    "No jobs yet": "Pas encore d'offres", "No jobs matched your config yet.": "Aucune offre ne correspond encore à votre configuration.",
    "No jobs fetched yet": "Aucune offre récupérée", "Nothing matches these filters": "Rien ne correspond à ces filtres",
    "Try “+ Unclear”, a wider experience range, or clear the summary tiles above.":
      "Essayez « + Pas clair », une expérience plus large, ou désélectionnez les tuiles ci-dessus.",
    "Run the “Fetch jobs” workflow on GitHub (Actions tab), or wait for the next scheduled run.":
      "Lancez le workflow « Fetch jobs » sur GitHub (onglet Actions), ou attendez la prochaine exécution.",
    "NEW": "NOUVEAU", "no longer listed": "plus en ligne", "⚠️ Location unclear": "⚠️ Lieu pas clair",
    "Match score": "Score de correspondance", "Save": "Enregistrer",
    // tracker
    "Your applications": "Vos candidatures",
    "Tap a stage to filter. Jobs with no reply after 7 days get a ⏰ follow-up reminder.":
      "Touchez une étape pour filtrer. Sans réponse après 7 jours, un rappel ⏰ vous invite à relancer.",
    "Saved": "Enregistrée", "Applied": "Postulé", "Interview": "Entretien", "Offer": "Offre", "Rejected": "Refusée",
    "Nothing here yet": "Rien pour l'instant", "Save ☆ jobs or missions, or mark them applied ✓, and they show up here.":
      "Enregistrez ☆ des offres ou des missions, ou marquez-les postulées ✓, et elles apparaîtront ici.",
    "Open ↗": "Ouvrir ↗", "Followed up": "Relancé", "Remove from tracker": "Retirer du suivi", "Status": "Statut",
    "Notes: contact name, salary discussed, next step…": "Notes : contact, salaire évoqué, prochaine étape…",
    "Notes: contact name, price discussed, next step…": "Notes : contact, prix évoqué, prochaine étape…",
    "🔒 Closed": "🔒 Fermée",
    // countries
    "Where can you live and work?": "Où pouvez-vous vivre et travailler ?",
    "What a job's location means for you, living in France as an EU citizen: whether you're allowed to work there, what you'd have to do if you moved, and how a foreign company can hire you without you moving.":
      "Ce que le lieu d'une offre signifie pour vous, qui vivez en France en tant que citoyen de l'UE : si vous pouvez y travailler, ce qu'il faudrait faire en cas de déménagement, et comment une entreprise étrangère peut vous embaucher sans que vous déménagiez.",
    "Search a country…": "Rechercher un pays…",
    "Country rules are written in English for now.": "Les règles par pays sont pour l'instant rédigées en anglais.",
    "Home": "Chez vous", "EU: move freely": "UE : libre circulation", "EEA: move freely": "EEE : libre circulation",
    "Switzerland: free movement agreement": "Suisse : accord de libre circulation", "UK: visa needed": "Royaume-Uni : visa nécessaire",
    "Outside Europe: visa needed": "Hors d'Europe : visa nécessaire", "Official info:": "Infos officielles :",
    "Right to work:": "Droit de travailler :", "If you move there:": "Si vous y déménagez :",
    "Don't want to move? Ask the recruiter if they can hire you in France:": "Pas envie de déménager ? Demandez au recruteur s'il peut vous embaucher en France :",
    "❌ This job is restricted to a place where you can't currently work, or to a timezone outside your hours.":
      "❌ Cette offre est limitée à un pays où vous ne pouvez pas travailler actuellement, ou à un fuseau horaire hors de vos heures.",
    // profile / settings
    "Settings": "Réglages", "Skills employers ask for": "Compétences demandées par les employeurs",
    "Skills you have": "Compétences que vous avez", "Skills to learn next": "Compétences à apprendre ensuite",
    "Learned one? Add it to config.yml → skills and the next fetch uses it.": "Vous en avez appris une ? Ajoutez-la dans config.yml → skills, la prochaine recherche l'utilisera.",
    "Move your tracker between phone & laptop": "Transférer votre suivi entre téléphone et ordinateur",
    "Your saved and applied jobs live in this browser. Copy them across with a file, or turn on free auto-sync below.":
      "Vos offres enregistrées et candidatures sont stockées dans ce navigateur. Copiez-les avec un fichier, ou activez la synchronisation gratuite ci-dessous.",
    "⬇ Export": "⬇ Exporter", "⬆ Import": "⬆ Importer", "Auto-sync (free, via a private GitHub Gist)": "Synchronisation auto (gratuite, via un Gist GitHub privé)",
    "On GitHub: Settings → Developer settings → Personal access tokens →": "Sur GitHub : Settings → Developer settings → Personal access tokens →",
    "→ Generate.": "→ Generate.", "Account permissions →": "Account permissions →", ". Nothing else.": ". Rien d'autre.",
    "Paste the token here on": "Collez le jeton ici sur",
    "device. The first device creates the gist; copy its Gist ID to the other device.": "appareil. Le premier appareil crée le gist ; copiez son Gist ID sur l'autre appareil.",
    "each": "chaque", "Token": "Jeton", "(created automatically on first sync)": "(créé automatiquement à la première synchro)",
    "⟳ Sync now": "⟳ Synchroniser", "Turn off": "Désactiver",
    "The token is stored only in this browser and only sent to api.github.com.": "Le jeton est stocké uniquement dans ce navigateur et envoyé uniquement à api.github.com.",
    "Your profile": "Votre profil", "Change it in": "Modifiez-le dans", "on GitHub. The next fetch uses it.": "sur GitHub. La prochaine recherche l'utilisera.",
    "Sources (last run)": "Sources (dernière exécution)",
    "Jobs refresh automatically every 6 hours. To refresh now: GitHub → Actions →": "Les offres se mettent à jour toutes les 6 heures. Pour mettre à jour maintenant : GitHub → Actions →",
    "→ Run workflow.": "→ Run workflow.", "Install as an app": "Installer comme une appli",
    "Safari → Share → Add to Home Screen.": "Safari → Partager → Sur l'écran d'accueil.", "Chrome menu → Install app.": "Menu Chrome → Installer l'appli.",
    "install icon in the address bar.": "icône d'installation dans la barre d'adresse.", "Laptop:": "Ordinateur :",
    "📘 Read the strategy guide: why remote applications get ignored": "📘 Lire le guide : pourquoi les candidatures en télétravail restent sans réponse",
    "Lives in": "Vit en", "Can work in": "Peut travailler en", "Would live in": "Pourrait vivre en", "Hours": "Horaires",
    "Level": "Niveau", "Experience": "Expérience", "No run yet.": "Pas encore d'exécution.", "failed": "échec", "ok": "ok",
    "Sync is off.": "Synchro désactivée.", "Not synced yet": "Pas encore synchronisé", "Syncing…": "Synchronisation…",
    // detail page
    "Close": "Fermer", "💼 Freelance mission": "💼 Mission freelance", "🔎 Job": "🔎 Offre d'emploi",
    "Budget": "Budget", "Category": "Catégorie", "Quick win": "Mission rapide", "⚡ Yes: small, clear scope": "⚡ Oui : petit périmètre, clair",
    "Bigger project": "Projet plus gros", "Client": "Client", "See posting": "Voir l'annonce", "Not stated": "Non précisé",
    "Where you can live": "Où vous pouvez vivre", "Experience asked": "Expérience demandée", "Salary": "Salaire", "Job type": "Type de contrat",
    "🌍 Where you can live": "🌍 Où vous pouvez vivre", "🧩 Your skills it mentions": "🧩 Vos compétences mentionnées",
    "contractor / EOR ok": "freelance / EOR possible", "contractor/EOR ok": "freelance / EOR possible",
    "✉️ How to reply": "✉️ Comment répondre", "A short, specific first message wins. Fill in the brackets:": "Un premier message court et précis fait la différence. Complétez les crochets :",
    "📋 Copy reply": "📋 Copier la réponse", "📋 Copy message": "📋 Copier le message", "📄 Description": "📄 Description",
    "No description.": "Pas de description.", "Open the full posting ↗": "Ouvrir l'annonce complète ↗",
    "Reply ↗": "Répondre ↗", "Apply ↗": "Postuler ↗", "☆ Save": "☆ Enregistrer", "★ Saved": "★ Enregistrée", "✓ Applied": "✓ Postulé",
    "Not interested": "Pas intéressé", "Reply template": "Modèle de réponse",
    "✉️ Apply smarter": "✉️ Postuler plus efficacement", "First message / cover note (edit the brackets):": "Premier message / lettre courte (complétez les crochets) :",
    "Find people to contact:": "Trouver des personnes à contacter :", "Engineers on LinkedIn": "Ingénieurs sur LinkedIn",
    "Recruiters on LinkedIn": "Recruteurs sur LinkedIn", "Company reviews (Glassdoor)": "Avis sur l'entreprise (Glassdoor)",
    "Welcome to the Jungle": "Welcome to the Jungle",
    "Apply within 48 hours: early applications get read.": "Postulez sous 48 h : les premières candidatures sont lues.",
    "Message one engineer there with 2 lines about why you fit.": "Envoyez 2 lignes à un ingénieur de l'équipe pour expliquer pourquoi vous correspondez.",
    "Say your location and hours up front (France, CET).": "Indiquez d'emblée votre localisation et vos horaires (France, CET).",
    "🌱 Junior-friendly:": "🌱 Accessible junior :",
    // toasts
    "Removed": "Retirée", "Saved to tracker": "Ajoutée au suivi", "Hidden": "Masquée", "Copied": "Copié",
    "Select & copy the text": "Sélectionnez et copiez le texte", "Exported": "Exporté", "Synced": "Synchronisé",
    "Add a token first": "Ajoutez d'abord un jeton", "Couldn't load jobs (offline?)": "Impossible de charger les offres (hors ligne ?)",
    "Gist created — copy the Gist ID to your other device": "Gist créé : copiez le Gist ID sur votre autre appareil",
    "Sync off (token forgotten)": "Synchro désactivée (jeton oublié)",
    "⚡ Apply session": "⚡ Session de candidatures",
    "Queue jobs and missions, then go through them one by one: your message is filled in, copied and the posting opens. You review and send; the app logs it.": "Ajoutez des offres et missions à la file, puis traitez-les une par une : votre message est rempli, copié, et l'annonce s'ouvre. Vous relisez et envoyez ; l'appli l'enregistre.",
    "☆ Add saved": "☆ Ajouter les enregistrées",
    "✨ Add my top 10": "✨ Ajouter mon top 10",
    "Clear": "Vider",
    "▶ Start applying": "▶ Commencer",
    "Your queue is empty. Add your saved items or your top 10.": "Votre file est vide. Ajoutez vos offres enregistrées ou votre top 10.",
    "▦ Table": "▦ Tableau",
    "▤ Cards": "▤ Cartes",
    "Search applications…": "Rechercher une candidature…",
    "🔎 Jobs": "🔎 Offres",
    "💼 Missions": "💼 Missions",
    "⏰ Follow-up due": "⏰ Relance à faire",
    "⬇ Export CSV": "⬇ Exporter en CSV",
    "Applied on": "Postulé le",
    "Title": "Intitulé",
    "Company": "Entreprise",
    "Type": "Type",
    "Channel": "Canal",
    "Follow-up": "Relance",
    "Notes": "Notes",
    "💼 Mission": "💼 Mission",
    "🔎 Job": "🔎 Offre",
    "✉️ Email": "✉️ E-mail",
    "🌐 Site": "🌐 Site",
    "Mark as followed up": "Marquer comme relancé",
    "✍️ My details (for your messages)": "✍️ Mes informations (pour vos messages)",
    "Used to fill in your application messages. Stored only in this browser (and in your private sync), never in the public repo.": "Utilisées pour remplir vos messages de candidature. Stockées uniquement dans ce navigateur (et votre synchro privée), jamais dans le dépôt public.",
    "Full name": "Nom complet",
    "Phone (optional)": "Téléphone (facultatif)",
    "City": "Ville",
    "LinkedIn URL": "URL LinkedIn",
    "Portfolio / GitHub URL": "URL portfolio / GitHub",
    "CV link (PDF / Google Drive)": "Lien du CV (PDF / Google Drive)",
    "Availability": "Disponibilité",
    "One-line headline": "Accroche en une ligne",
    "Your best result, with a number": "Votre meilleure réalisation, chiffrée",
    "Day rate for missions (optional)": "TJM pour les missions (facultatif)",
    "Edit message templates": "Modifier les modèles de message",
    "Placeholders: {name} {headline} {achievement} {availability} {rate} {city} {email} {phone} {linkedin} {portfolio} {cv} {title} {company} {skills} {years}. A line whose placeholder is empty is left out.": "Variables : {name} {headline} {achievement} {availability} {rate} {city} {email} {phone} {linkedin} {portfolio} {cv} {title} {company} {skills} {years}. Une ligne dont la variable est vide est retirée.",
    "Job · English": "Offre · anglais",
    "Job · French": "Offre · français",
    "Mission · English": "Mission · anglais",
    "Mission · French": "Mission · français",
    "↺ Reset templates": "↺ Réinitialiser les modèles",
    "Templates reset": "Modèles réinitialisés",
    "✓ Details complete": "✓ Informations complètes",
    "Filled in from your details. Review, then send.": "Rempli avec vos informations. Relisez, puis envoyez.",
    "Done": "Terminé",
    "📋 See my applications": "📋 Voir mes candidatures",
    "✉️ Your reply": "✉️ Votre réponse",
    "✉️ Your message": "✉️ Votre message",
    "See full details": "Voir le détail",
    "📋 Copy & open posting": "📋 Copier et ouvrir l'annonce",
    "✉️ Send by email": "✉️ Envoyer par e-mail",
    "✓ Applied → next": "✓ Postulé → suivante",
    "Skip": "Passer",
    "Message": "Message",
    "Move up": "Monter",
    "Remove": "Retirer",
    "Message copied: paste it on the page that opened": "Message copié : collez-le sur la page qui s'est ouverte",
    "Logged as applied": "Enregistrée comme postulée",
    "➕ Add to apply queue": "➕ Ajouter à la file",
    "Added to apply queue": "Ajoutée à la file",
    // country names (badges, reasons)
    "Austria": "Autriche", "Belgium": "Belgique", "Bulgaria": "Bulgarie", "Croatia": "Croatie", "Cyprus": "Chypre", "Czechia": "Tchéquie", "Denmark": "Danemark", "Estonia": "Estonie", "Finland": "Finlande", "France": "France", "Germany": "Allemagne", "Greece": "Grèce", "Hungary": "Hongrie", "Ireland": "Irlande", "Italy": "Italie", "Latvia": "Lettonie", "Lithuania": "Lituanie", "Luxembourg": "Luxembourg", "Malta": "Malte", "Netherlands": "Pays-Bas", "Poland": "Pologne", "Portugal": "Portugal", "Romania": "Roumanie", "Slovakia": "Slovaquie", "Slovenia": "Slovénie", "Spain": "Espagne", "Sweden": "Suède", "Norway": "Norvège", "Iceland": "Islande", "Liechtenstein": "Liechtenstein", "Switzerland": "Suisse", "United Kingdom": "Royaume-Uni", "United States": "États-Unis", "Canada": "Canada", "Brazil": "Brésil", "India": "Inde", "Mexico": "Mexique", "Argentina": "Argentine", "Australia": "Australie",
    // backend reasons & notes
    "Worldwide": "Monde entier", "Location not stated — check the posting": "Lieu non précisé : vérifiez l'annonce",
    "Location not stated · contractor-friendly": "Lieu non précisé · ouvert aux freelances",
    "Description says US-only / US work authorization": "L'annonce exige de vivre / pouvoir travailler aux États-Unis",
    "Lists your region, but text mentions US-only terms": "Mentionne votre région, mais le texte parle de conditions US uniquement",
    "junior / entry-level title": "intitulé junior / débutant",
    "Reply on Codeur.com. Sending an offer needs a paid Codeur subscription; a free account only gets the project alerts by email.":
      "Répondez sur Codeur.com. Envoyer une offre nécessite un abonnement Codeur payant ; un compte gratuit reçoit seulement les alertes par e-mail.",
    "Bid on Freelancer.com. Free accounts get a limited number of bids per month, and the platform takes a fee on projects you win.":
      "Proposez une offre sur Freelancer.com. Les comptes gratuits ont un nombre limité d'offres par mois, et la plateforme prend une commission sur les projets gagnés.",
    "Email the poster directly (contact is usually in the post). Free, and you talk to the decision maker.":
      "Écrivez directement à l'auteur (le contact est souvent dans l'annonce). Gratuit, et vous parlez au décideur.",
    "Apply on the job board (free). It's a contract/freelance role, so you'd invoice as a freelancer (e.g. micro-entreprise) or via portage salarial.":
      "Postulez sur le site d'offres (gratuit). C'est une mission en freelance : vous factureriez en indépendant (ex. micro-entreprise) ou via le portage salarial.",
  };
  // Templates with variables: t("Showing {n} of {total} jobs", {n, total})
  const FR_T = {
    "{a} applications · {i} interviews · response rate {r}% · {d} follow-ups due": "{a} candidatures · {i} entretiens · taux de réponse {r} % · {d} relances à faire",
    "applied {t}": "postulé {t}",
    "saved {t}": "enregistrée {t}",
    "{n} in queue": "{n} dans la file",
    "{n} added to the queue": "{n} ajoutée(s) à la file",
    "Fill in your details in Profile → My details first (missing: {m}).": "Remplissez d'abord vos informations dans Profil → Mes informations (manquant : {m}).",
    "Fill in your details in Profile → My details to complete this message (missing: {m}).": "Remplissez vos informations dans Profil → Mes informations pour compléter ce message (manquant : {m}).",
    "Missing: {m}": "Manquant : {m}",
    "{n} applications sent": "{n} candidatures envoyées",
    "{s} skipped. They're logged in your table; a ⏰ follow-up reminder appears in {d} days.": "{s} passée(s). Tout est dans votre tableau ; un rappel ⏰ de relance apparaîtra dans {d} jours.",
    "{i} / {n}": "{i} / {n}",
    "Showing {n} of {total} jobs": "{n} offres sur {total}",
    " · ⚠️ {u} unclear · ❌ {x} can't hire you from {home}": " · ⚠️ {u} pas claires · ❌ {x} ne peuvent pas vous embaucher depuis {home}",
    "Showing {n} of {total} missions · freshest and quickest first": "{n} missions sur {total} · les plus récentes et rapides d'abord",
    "✅ from {home}": "✅ depuis {home}", "✅ From {home}": "✅ Depuis {home}", "🧳 Move to {c}": "🧳 Déménager : {c}",
    "❌ {c} only": "❌ {c} uniquement", "❌ Restricted": "❌ Restreint", "another country": "un autre pays",
    "Show more ({n})": "Voir plus ({n})", "Updated {t}": "Mis à jour {t}", "No data yet": "Pas encore de données",
    "📝 Your notes · {s}": "📝 Vos notes · {s}", "{kept} kept / {raw} fetched": "{kept} gardées / {raw} récupérées",
    "{y} years": "{y} ans", "Last synced {t}": "Dernière synchro {t}", "Sync failed: {e}": "Échec de la synchro : {e}",
    "Imported ({n} updated)": "Importé ({n} mises à jour)", "Import failed: {e}": "Échec de l'import : {e}",
    "Marked applied — follow up in {d} days": "Marquée postulée : relancez dans {d} jours",
    "⏰ No reply after {d} days — send a short follow-up (or message an engineer there).":
      "⏰ Pas de réponse après {d} jours : envoyez une courte relance (ou écrivez à un ingénieur de l'équipe).",
    "{x}, {c}. Open details": "{x}, {c}. Ouvrir le détail", "🎓 {l} est.": "🎓 {l} est.",
    "Based on {n} jobs you could realistically get.": "Basé sur {n} offres réalistes pour vous.",
    "{n} closed postings hidden": "{n} annonces fermées masquées",
    "Last reviewed {d}.": "Dernière vérification : {d}.",
    "✅ You can do this job while living in {home}. Nothing to change for you. If the company is based abroad, it still has to employ you under French rules (French payroll, an Employer of Record, or a contractor setup). That's normal and their job, not yours.":
      "✅ Vous pouvez faire ce travail en vivant en {home}. Rien à changer pour vous. Si l'entreprise est à l'étranger, elle doit tout de même vous employer selon les règles françaises (paie française, Employer of Record, ou statut freelance). C'est normal, et c'est à elle de s'en occuper.",
    "🧳 This company only hires people who live in {c}. As an EU citizen you're allowed to move there and work, with no visa. Here's what that involves:":
      "🧳 Cette entreprise n'embauche que des personnes qui résident dans ce pays : {c}. En tant que citoyen de l'UE, vous pouvez y déménager et travailler, sans visa. Voici ce que cela implique :",
    "⚠️ The posting doesn't say where you must live. Before applying, ask: \"Can you employ someone living in France?\" These explain the possible answers:":
      "⚠️ L'annonce ne dit pas où vous devez vivre. Avant de postuler, demandez : « Pouvez-vous employer quelqu'un qui vit en France ? » Voici les réponses possibles :",
  };
  // Backend-generated reasons with names inside
  const FR_RX = [
    [/^Open to people in (.+?)( \(.+\))?$/, "Ouvert aux résidents : $1$2"],
    [/^Anywhere in (EMEA|Europe|the EU) \(incl\. (.+?)\)(.*)$/, (m, r, h, rest) => `Partout en ${({ EMEA: "EMEA", Europe: "Europe", "the EU": "UE" })[r]} (dont ${h})${rest}`],
    [/^Must live in (.+): you'd need to move$/, "Résidence exigée : $1 (il faudrait déménager)"],
    [/^Must live in (.+)$/, "Résidence exigée : $1"],
    [/^Restricted to (.+)$/, "Réservé à : $1"],
    [/^Timezone required: (.+)$/, "Fuseau horaire exigé : $1"],
    [/^Timezone fits you(.*)$/, "Le fuseau horaire vous convient$1"],
    [/^Worldwide · contractor\/EOR$/, "Monde entier · freelance/EOR"],
    [/^posting asks (.+)$/, "l'annonce demande $1"],
    [/^says “(.+)”$/, "mentionne « $1 »"],
    [/^(\d+)h ago$/, "il y a $1 h"], [/^(\d+)d ago$/, "il y a $1 j"], [/^just now$/, "à l'instant"],
    [/^(.+) yrs experience$/, "$1 ans d'expérience demandés"], [/^🎓 (.+) yrs( est\.)?$/, (m, a, e) => `🎓 ${a} ans${e ? " est." : ""}`],
  ];

  let lang = "en";
  try { lang = localStorage.getItem("jobseeker.lang") || (navigator.language || "").slice(0, 2); } catch { /* ignore */ }
  if (lang !== "fr") lang = "en";

  function fill(s, vars) { return s.replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m)); }
  function trExact(s) {
    if (lang !== "fr") return null;
    if (FR[s] != null) return FR[s];
    for (const [rx, rep] of FR_RX) if (rx.test(s)) return trCountries(s.replace(rx, rep));
    return null;
  }
  const COUNTRY_RX = new RegExp("\\b(" + Object.keys({ "Austria": "Autriche", "Belgium": "Belgique", "Bulgaria": "Bulgarie", "Croatia": "Croatie", "Cyprus": "Chypre", "Czechia": "Tchéquie", "Denmark": "Danemark", "Estonia": "Estonie", "Finland": "Finlande", "France": "France", "Germany": "Allemagne", "Greece": "Grèce", "Hungary": "Hongrie", "Ireland": "Irlande", "Italy": "Italie", "Latvia": "Lettonie", "Lithuania": "Lituanie", "Luxembourg": "Luxembourg", "Malta": "Malte", "Netherlands": "Pays-Bas", "Poland": "Pologne", "Portugal": "Portugal", "Romania": "Roumanie", "Slovakia": "Slovaquie", "Slovenia": "Slovénie", "Spain": "Espagne", "Sweden": "Suède", "Norway": "Norvège", "Iceland": "Islande", "Liechtenstein": "Liechtenstein", "Switzerland": "Suisse", "United Kingdom": "Royaume-Uni", "United States": "États-Unis", "Canada": "Canada", "Brazil": "Brésil", "India": "Inde", "Mexico": "Mexique", "Argentina": "Argentine", "Australia": "Australie" }).join("|") + ")\\b", "g");
  const trCountries = (v) => (lang === "fr" && typeof v === "string" ? v.replace(COUNTRY_RX, (m) => FR[m] || m) : v);
  function t(s, vars) {
    if (lang === "fr" && vars) vars = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, k === "c" || k === "home" ? trCountries(v) : v]));
    if (lang === "fr" && FR_T[s] != null) return fill(FR_T[s], vars);
    const ex = trExact(s);
    return fill(ex != null ? ex : s, vars);
  }

  const ORIG = new WeakMap();
  const ATTRS = ["placeholder", "aria-label", "title"];
  const skip = (el) => !el || el.closest("[data-noi18n], script, style, textarea");
  function translateNode(n) {
    if (n.nodeType === 3) {
      if (!n.nodeValue.trim() || skip(n.parentElement)) return;
      const en = ORIG.has(n) ? ORIG.get(n) : n.nodeValue;
      ORIG.set(n, en);
      const key = en.trim(), tr = trExact(key);
      const next = tr != null ? en.replace(key, tr) : en;
      if (n.nodeValue !== next) n.nodeValue = next;
      return;
    }
    if (n.nodeType !== 1 || skip(n)) return;
    for (const a of ATTRS) {
      if (!n.hasAttribute(a)) continue;
      const k = "i18n" + a.replace(/-(\w)/g, (m, c) => c.toUpperCase());
      if (!(k in n.dataset)) n.dataset[k] = n.getAttribute(a);
      const en = n.dataset[k], tr = trExact(en);
      n.setAttribute(a, tr != null ? tr : en);
    }
    for (const c of n.childNodes) translateNode(c);
  }
  function apply(root = document.body) { translateNode(root); document.documentElement.lang = lang; }

  const obs = new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) translateNode(n);
  });

  window.I18N = {
    t, apply,
    get lang() { return lang; },
    set(l) { lang = l === "fr" ? "fr" : "en"; try { localStorage.setItem("jobseeker.lang", lang); } catch { /* ignore */ } apply(); },
    start() { apply(); obs.observe(document.body, { childList: true, subtree: true }); },
  };
})();
