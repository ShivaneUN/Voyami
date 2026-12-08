// ==========================================================
//  LES DONNÉES DE DÉPART DU VOYAGE
//  C'est ce que tout le monde voit tant que personne n'a
//  rien modifié avec le bouton « Modifier ».
//
//  Une étape = un bloc { ... }
//  - nuits : le nombre de nuits sur place
//  - hotels : la liste des hôtels ; celui qui a choisi: true
//    est compté dans le budget
//  - activites : min = prix, max = prix maximum (facultatif)
//    groupe: true = prix pour tout le groupe (sinon par personne)
//    inclus: false = l'activité n'est pas comptée dans le budget
// ==========================================================
const GYG_SIEM_REAP = "https://www.getyourguide.com/fr-fr/siem-reap-l274/";

const VOYAGE_PAR_DEFAUT = {
  depart: "2026-12-07",         // date d'arrivée à la 1re étape (année-mois-jour)
  transportParPersonne: 173,    // total des trajets pour 1 personne
  etapes: [
    {
      nom: "Siem Reap", nuits: 4, couleur: "#b45309",
      resume: "Angkor Wat, Phnom Kulen, Old Market",
      lat: 13.3633, lng: 103.8564,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/20171126_Angkor_Wat_4712_DxO.jpg/1280px-20171126_Angkor_Wat_4712_DxO.jpg",
      hotels: [
        { nom: "Hello Cambodia Boutique", prix: 15.98, site: "Booking", lien: "https://www.booking.com/hotel/kh/hello-cambodia-boutique.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Angkor Wat en tuktuk", min: 37, lien: GYG_SIEM_REAP + "visite-en-petit-groupe-d-angkor-wat-au-lever-du-soleil-avec-petit-dejeuner-t430228", note: "Lever de soleil et circuit des temples." },
        { nom: "Cascade Phnom Kulen, avec guide", min: 42.19, lien: GYG_SIEM_REAP + "cascade-de-phnom-kulen-et-les-1-000-lingas-sacres-avec-dejeuner-t164601", note: "Montagne sacrée et cascade." },
        { nom: "Old Market (Psar Chas)", min: 0 },
        { nom: "Dîner spectacle Apsara", min: 19 }
      ]
    },
    {
      nom: "Battambang", nuits: 2, couleur: "#15803d",
      resume: "Train de bambou, journée en tuktuk",
      lat: 13.0957, lng: 103.2022,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Aerial_view_of_Battambang_city.jpg/1280px-Aerial_view_of_Battambang_city.jpg",
      hotels: [
        { nom: "Blue Diamond Hostel", prix: 5.5, site: "Booking", lien: "https://www.booking.com/hotel/kh/blue-diamond.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Journée en tuktuk", min: 17.58 },
        { nom: "Train de bambou (Norry)", min: 5 }
      ]
    },
    {
      nom: "Khemarak Phoumin", nuits: 2, couleur: "#0f766e",
      resume: "Cascade de Tatai, mangrove de Peam Krasaop",
      lat: 11.586, lng: 103.128,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Koh_Kong_mangrove_forest.jpg/1280px-Koh_Kong_mangrove_forest.jpg",
      hotels: [
        { nom: "JJs Residence", prix: 47.8, site: "Booking", lien: "https://www.booking.com/hotel/kh/jjs-residence.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Chute de Tatai", min: 8 },
        { nom: "Mangrove de Peam Krasaop", min: 1.09 },
        { nom: "Tuktuk", min: 12 },
        { nom: "Bateau dans la mangrove", min: 2.2, max: 7.5 }
      ]
    },
    {
      nom: "Sihanoukville", nuits: 2, couleur: "#1d4ed8",
      resume: "Wat Leu, marché, Independence Beach",
      lat: 10.6271, lng: 103.5221,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Sihanoukville_-_Independence_beach_in_the_morning.jpg/1280px-Sihanoukville_-_Independence_beach_in_the_morning.jpg",
      hotels: [
        { nom: "Sok Sabay Resort", prix: 25, site: "Booking", lien: "https://www.booking.com/hotel/kh/sok-sabay-hotel.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Temple Wat Leu", min: 0, lien: "https://generationvoyage.fr/visiter-sihanoukville-faire-voir/", note: "Temple sur la colline, vue panoramique." },
        { nom: "Marché Phsar Leu", min: 0, lien: "https://generationvoyage.fr/visiter-sihanoukville-faire-voir/" },
        { nom: "Independence Beach", min: 0, lien: "https://www.tripadvisor.fr/Attraction_Review-g325573-d7256740-Reviews-Independence_Beach-Sihanoukville_Sihanoukville_Province.html" }
      ]
    },
    {
      nom: "Koh Rong Samloem", nuits: 5, couleur: "#0e7490",
      resume: "Saracen, Lazy et Sunset Beach",
      lat: 10.5917, lng: 103.2975,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Saracen_Bay_panoramic_view%2C_Koh_Rong_Sanloem%2C_Cambodia%2C_June_2014.jpg/1280px-Saracen_Bay_panoramic_view%2C_Koh_Rong_Sanloem%2C_Cambodia%2C_June_2014.jpg",
      hotels: [
        { nom: "KAMAKU Bungalows", prix: 79.4, site: "Booking", lien: "https://www.booking.com/hotel/kh/kamaku-bungalows.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Saracen Bay", min: 0 },
        { nom: "Lazy Beach", min: 0 },
        { nom: "Sunset Beach", min: 0 },
        { nom: "M'Pay Bay", min: 10, max: 20, note: "Pas accessible à pied : prévoir un bateau-taxi." }
      ]
    },
    {
      nom: "Kampot", nuits: 3, couleur: "#be185d",
      resume: "Parc de Bokor, Kampot et Kep",
      lat: 10.6104, lng: 104.1819,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Kampot_Riverfront_Scene_-_Kampot_-_Cambodia_%2848501740381%29.jpg/1280px-Kampot_Riverfront_Scene_-_Kampot_-_Cambodia_%2848501740381%29.jpg",
      hotels: [
        { nom: "Eden Eco Village", prix: 21.9, site: "Booking", lien: "https://www.booking.com/hotel/kh/eden-eco-village.fr.html", choisi: true }
      ],
      activites: [
        { nom: "Parc national de Bokor, avec guide", min: 25 },
        { nom: "Kampot et Kep, avec guide", min: 27 }
      ]
    },
    {
      nom: "Phnom Penh", nuits: 5, couleur: "#b91c1c",
      resume: "Palais Royal, musée, croisière",
      lat: 11.5564, lng: 104.9282,
      photo: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Royal_Palace%2C_Phnom_Penh_Cambodia_1.jpg/1280px-Royal_Palace%2C_Phnom_Penh_Cambodia_1.jpg",
      hotels: [
        { nom: "Check Inn Royal Palace", prix: 47.6, site: "Trip.com", lien: "https://fr.trip.com/hotels/detail/?cityId=303&hotelId=107844200&checkIn=2026-12-25&checkOut=2026-12-30&adult=2&curr=EUR", choisi: true }
      ],
      activites: [
        { nom: "Palais Royal", min: 10 },
        { nom: "Musée national", min: 10, lien: "https://www.nmc.gov.kh/", note: "Adultes 10 €, 10–17 ans 5 €." },
        { nom: "Croisière au coucher du soleil", min: 22.31, lien: "https://www.viator.com/fr-FR/tours/Phnom-Penh/Sunset-Cruise-with-unlimited-beer-and-soft-drinks-English-speaking-guide-on-board/d5425-92485P30" }
      ]
    }
  ]
};

// ==========================================================
//  LES TRANSPORTS DE DÉPART (repris de l'ancienne version)
//  Pour chaque étape :
//  - trajets : pour aller à l'étape suivante. Chaque trajet a
//    plusieurs options ; celle qui a choisi: true est comptée
//    dans le budget (prix par personne, sauf groupe: true)
//  - surPlace : comment aller aux visites depuis l'hôtel
//  Si une étape en ligne n'a pas encore de transports, le site
//  reprend ceux-ci automatiquement (en cherchant le même nom).
// ==========================================================
const TRANSPORTS_PAR_DEFAUT = {
  "Siem Reap": {
    "surPlace": [],
    "trajets": [
      {
        "titre": "Aller à Battambang",
        "note": "Horaires et prix à confirmer. Coche l’option choisie.",
        "options": [
          {
            "nom": "MINI BUS",
            "min": 7,
            "max": 0,
            "details": "DEPART 6H30/8H30/12H30/15H30 - durée 3H",
            "liens": [],
            "choisi": true,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Battambang": {
    "surPlace": [],
    "trajets": [
      {
        "titre": "Aller à Koh Kong / Tatai",
        "note": "Peu de bus directs — souvent 2 segments ou chauffeur privé. Les lodges organisent souvent le transfert.",
        "options": [
          {
            "nom": "TAXI VAN PRIVE",
            "min": 127,
            "max": 0,
            "details": "Porte a porte",
            "liens": [
              {
                "texte": "getyourguide.com",
                "url": "https://www.getyourguide.com/fr-fr/battambang-l145944/transfert-en-taxi-prive-entre-battambang-et-koh-kong-t867517?_pc=1,2&date_from=2026-12-13"
              }
            ],
            "choisi": true,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Khemarak Phoumin": {
    "surPlace": [],
    "trajets": [
      {
        "titre": "Aller à Sihanoukville",
        "note": "Remonter d’abord vers la route (Tatai / Koh Kong) puis bus vers la côte.",
        "options": [
          {
            "nom": "BUS",
            "min": 11,
            "max": 0,
            "details": "Trajet 5H30 Depart a 13H",
            "liens": [
              {
                "texte": "12go.asia",
                "url": "https://12go.asia/en/bus/koh-kong-virak-buntham/sihanoukville?date=2026-07-28"
              }
            ],
            "choisi": true,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Sihanoukville": {
    "surPlace": [
      {
        "nom": "Port ferry (Autonomous Port)",
        "details": "Tuktuk / Grab · ~€3–8 selon l’hôtel · arriver 30–45 min avant le ferry",
        "liens": []
      }
    ],
    "trajets": [
      {
        "titre": "Aller à Koh Rong Samloem (ferry)",
        "note": "Départ : Sihanoukville Autonomous Port. ~45–60 min. A/R ouvert typique ~€25 · aller ~€12–15. Horaires indicatifs — reconfirmer en ligne.",
        "options": [
          {
            "nom": "GTVC Speedboat",
            "min": 14,
            "max": 0,
            "details": "→ Samloem (Saracen) : 9h · 12h · 15h (souvent aussi 8h, 11h, 14h, 16h)\n← retour : ~ 9h45 · 12h45 · 15h45",
            "liens": [
              {
                "texte": "GTVC Speedboat",
                "url": "https://gtvcspeedboatcambodia.com"
              }
            ],
            "choisi": true,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Koh Rong Samloem": {
    "surPlace": [],
    "trajets": [
      {
        "titre": "Aller à Koh Ta Kiev",
        "note": "Pas de liaison directe fiable — via Sihanoukville puis bateau Otres / Ream. Total ferry + bateau île.",
        "options": [
          {
            "nom": "1) Ferry Samloem → Sihanoukville",
            "min": 12,
            "max": 15,
            "details": "Mêmes compagnies :\nRetours typiques Saracen : 9h30–10h30 · 12h30–13h30 · 15h30–16h30\nSunBoo — compter ~30 min de marche jusqu’à Saracen avant le ferry (ou bateau-taxi)",
            "liens": [
              {
                "texte": "GTVC",
                "url": "https://www.gtvcspeedboatcambodia.com/"
              },
              {
                "texte": "Buva Sea",
                "url": "https://buvasea.com/"
              },
              {
                "texte": "Island Speed Ferry",
                "url": "https://islandspeedferry.com/"
              }
            ],
            "choisi": false,
            "groupe": false
          }
        ]
      },
      {
        "titre": "Aller à Sihanoukville",
        "note": "Horaires et prix à confirmer. Coche l’option choisie.",
        "options": [
          {
            "nom": "GTVC Speedboat",
            "min": 14,
            "max": 0,
            "details": "Samloem (Saracen) : 9h · 12h · 15h (souvent aussi 8h, 11h, 14h, 16h)\n← retour : ~ 9h45 · 12h45 · 15h45",
            "liens": [
              {
                "texte": "",
                "url": "https://gtvcspeedboatcambodia.com"
              }
            ],
            "choisi": true,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Kampot": {
    "surPlace": [
      {
        "nom": "Parc de Bokor",
        "details": "Scooter ~€5–10 / jour · tuktuk / voiture journée ~€15–25\nKarma Traders — ~30 min · 15,7 km\nMontagne Boutique — ~30 min · 16,8 km",
        "liens": []
      },
      {
        "nom": "Kep",
        "details": "Scooter ou tuktuk · A/R / demi-journée ~€15–25\nKarma Traders — ~30 min · 18,7 km\nMontagne Boutique — ~30 min · 17,9 km (légèrement plus proche)",
        "liens": []
      }
    ],
    "trajets": [
      {
        "titre": "Aller à Phnom Penh",
        "note": "Plusieurs bus / jour. Départs tôt le matin fréquents.",
        "options": [
          {
            "nom": "Bus VIP",
            "min": 7,
            "max": 12,
            "details": "Pick-up possible près de Karma Traders / Montagne — demander à la réception",
            "liens": [
              {
                "texte": "Giant Ibis",
                "url": "https://www.giantibis.com/"
              },
              {
                "texte": "Larryta",
                "url": "https://larrytabus.com/"
              },
              {
                "texte": "Virak Buntham",
                "url": "https://www.vireakbuntham.com/"
              },
              {
                "texte": "12Go",
                "url": "https://12go.asia/"
              }
            ],
            "choisi": false,
            "groupe": false
          },
          {
            "nom": "Minivan / taxi privé",
            "min": 50,
            "max": 80,
            "details": "Porte-à-porte jusqu’à Cambodiana, Pavilion ou Apsor.",
            "liens": [],
            "choisi": false,
            "groupe": false
          },
          {
            "nom": "Via Kep (si jour d’excursion)",
            "min": 30,
            "max": 45,
            "details": "Possible de remonter Kep → Phnom Penh en bus / van (moins de fréquences).",
            "liens": [],
            "choisi": false,
            "groupe": false
          }
        ]
      }
    ]
  },
  "Phnom Penh": {
    "surPlace": [
      {
        "nom": "Palais Royal",
        "details": "Pavilion — à pied ~7 min · 0,56 km (Gratuit)\nApsor Palace — à pied ~7 min · 0,54 km (Gratuit)\nHotel Cambodiana — à pied ~9 min · 0,71 km · ou Grab ~€1–3",
        "liens": []
      },
      {
        "nom": "Musée national",
        "details": "Pavilion — à pied ~10 min\nApsor Palace — à pied ~11 min\nCambodiana — à pied ~13 min · ou tuktuk ~€1–3",
        "liens": []
      },
      {
        "nom": "Croisière sunset",
        "details": "Hotel Cambodiana — embarcadère devant l’hôtel (0 $)\nPavilion — tuktuk ~5 min · ~€2–4\nApsor Palace — tuktuk ~4 min · ~€2–4",
        "liens": []
      }
    ],
    "trajets": [
      {
        "titre": "Départ / aéroport",
        "note": "Aéroport PNH ~30–60 min selon trafic.",
        "options": [
          {
            "nom": "Grab / PassApp / taxi",
            "min": 9,
            "max": 15,
            "details": "Depuis Cambodiana, Pavilion ou Apsor — tarif proche pour les trois (centre-ville).",
            "liens": [],
            "choisi": false,
            "groupe": false
          },
          {
            "nom": "Transfert hôtel",
            "min": 15,
            "max": 25,
            "details": "Réserver la veille à la réception — pratique tôt le matin.",
            "liens": [],
            "choisi": false,
            "groupe": false
          }
        ]
      }
    ]
  }
};
