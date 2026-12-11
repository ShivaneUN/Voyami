// ==========================================================
//  PHRASES.JS — phrases utiles pour voyager, avec prononciation
//  La prononciation est écrite à la française. C'est une aide
//  approximative : elle ne remplace pas une vraie écoute.
// ==========================================================
const PHRASES_UTILES = {
  km: [
    { sens: "Bonjour", texte: "សួស្តី", prono: "sour-sdei" },
    { sens: "Bonjour (matin)", texte: "អរុណសួស្ដី", prono: "ah-run-suo-sdei" },
    { sens: "Je suis perdu(e)", texte: "ខ្ញុំវង្វេងផ្លូវ", prono: "khnhom vong-veng plov" },
    { sens: "Où sont les toilettes ?", texte: "បង្គន់នៅឯណា?", prono: "bang-kon nov ae-na ?" },
    { sens: "C'est délicieux", texte: "ឆ្ងាញ់", prono: "chhnganh" },
    { sens: "Épicé", texte: "ហិរ", prono: "hel" },
    { sens: "Je veux aller à …", texte: "ខ្ញុំចង់ទៅ …", prono: "khnhom chang tov …" },
    { sens: "Marché", texte: "ផ្សារ", prono: "phsar" }
  ],
  en: [
    { sens: "Bonjour", texte: "Hello", prono: "hè-lô" },
    { sens: "Merci", texte: "Thank you", prono: "thank you" },
    { sens: "Combien ça coûte ?", texte: "How much is it?", prono: "haou meutch iz it ?" },
    { sens: "Où sont les toilettes ?", texte: "Where is the toilet?", prono: "wèr iz the toilette ?" },
    { sens: "Je suis perdu(e)", texte: "I'm lost", prono: "aïm lost" },
    { sens: "Au secours !", texte: "Help!", prono: "help !" }
  ],
  de: [
    { sens: "Bonjour", texte: "Hallo", prono: "hallo" },
    { sens: "Merci", texte: "Danke", prono: "dan-keu" },
    { sens: "Combien ça coûte ?", texte: "Was kostet das?", prono: "vass kos-tet das ?" },
    { sens: "Où sont les toilettes ?", texte: "Wo ist die Toilette?", prono: "vo ist di toa-lèt-teu ?" },
    { sens: "Je suis perdu(e)", texte: "Ich habe mich verlaufen", prono: "ich ha-beu mich fer-lau-feu(n)" },
    { sens: "Au secours !", texte: "Hilfe!", prono: "hil-feu !" }
  ],
  es: [
    { sens: "Bonjour", texte: "Hola", prono: "ola" },
    { sens: "Merci", texte: "Gracias", prono: "gra-sias" },
    { sens: "Combien ça coûte ?", texte: "¿Cuánto cuesta?", prono: "kouanto kouesta ?" },
    { sens: "Où sont les toilettes ?", texte: "¿Dónde están los baños?", prono: "donde estan los banios ?" },
    { sens: "Je suis perdu(e)", texte: "Estoy perdido/a", prono: "estoï perdido/a" },
    { sens: "Au secours !", texte: "¡Socorro!", prono: "sokorro !" }
  ],
  it: [
    { sens: "Bonjour", texte: "Buongiorno", prono: "bouon-djorno" },
    { sens: "Merci", texte: "Grazie", prono: "gratsié" },
    { sens: "Combien ça coûte ?", texte: "Quanto costa?", prono: "kouanto kosta ?" },
    { sens: "Où sont les toilettes ?", texte: "Dov'è il bagno?", prono: "dové il banyo ?" },
    { sens: "Je suis perdu(e)", texte: "Mi sono perso/a", prono: "mi sono pèrso/a" },
    { sens: "Au secours !", texte: "Aiuto!", prono: "aïouto !" }
  ],
  pt: [
    { sens: "Bonjour", texte: "Olá", prono: "ola" },
    { sens: "Merci", texte: "Obrigado/a", prono: "obrigadou/a" },
    { sens: "Combien ça coûte ?", texte: "Quanto custa?", prono: "kouantou koustà ?" },
    { sens: "Où sont les toilettes ?", texte: "Onde fica o banheiro?", prono: "onde fika ou banhèiro ?" },
    { sens: "Je suis perdu(e)", texte: "Estou perdido/a", prono: "ichtô perdidou/a" },
    { sens: "Au secours !", texte: "Socorro!", prono: "sokorrou !" }
  ],
  nl: [
    { sens: "Bonjour", texte: "Hallo", prono: "hallo" },
    { sens: "Merci", texte: "Dank je", prono: "dank yeu" },
    { sens: "Combien ça coûte ?", texte: "Hoeveel kost dit?", prono: "houvéel kost dit ?" },
    { sens: "Où sont les toilettes ?", texte: "Waar is het toilet?", prono: "war is het toilèt ?" },
    { sens: "Je suis perdu(e)", texte: "Ik ben verdwaald", prono: "ik ben verdwald" },
    { sens: "Au secours !", texte: "Help!", prono: "help !" }
  ],
  pl: [
    { sens: "Bonjour", texte: "Dzień dobry", prono: "djène dobri" },
    { sens: "Merci", texte: "Dziękuję", prono: "djènkouyé" },
    { sens: "Combien ça coûte ?", texte: "Ile to kosztuje?", prono: "ilé to koch-tou-yé ?" },
    { sens: "Où sont les toilettes ?", texte: "Gdzie jest toaleta?", prono: "gdjé yest toa-lèta ?" },
    { sens: "Je suis perdu(e)", texte: "Zgubiłem się", prono: "zgou-bi-ouem chié" },
    { sens: "Au secours !", texte: "Pomocy!", prono: "pomotsi !" }
  ],
  ru: [
    { sens: "Bonjour", texte: "Здравствуйте", prono: "zdrastvouïtié" },
    { sens: "Merci", texte: "Спасибо", prono: "spassiba" },
    { sens: "Combien ça coûte ?", texte: "Сколько стоит?", prono: "skolko stoit ?" },
    { sens: "Où sont les toilettes ?", texte: "Где туалет?", prono: "gdié toualèt ?" },
    { sens: "Je suis perdu(e)", texte: "Я заблудился", prono: "ya zablou-dilsya" },
    { sens: "Au secours !", texte: "Помогите!", prono: "pamagiti !" }
  ],
  el: [
    { sens: "Bonjour", texte: "Γεια σας", prono: "ya sas" },
    { sens: "Merci", texte: "Ευχαριστώ", prono: "efkharisto" },
    { sens: "Combien ça coûte ?", texte: "Πόσο κοστίζει;", prono: "poso kosti-zi ?" },
    { sens: "Où sont les toilettes ?", texte: "Πού είναι η τουαλέτα;", prono: "pou ine i toualéta ?" },
    { sens: "Je suis perdu(e)", texte: "Έχω χαθεί", prono: "ekho khathi" },
    { sens: "Au secours !", texte: "Βοήθεια!", prono: "voithia !" }
  ],
  sv: [
    { sens: "Bonjour", texte: "Hej", prono: "hé" },
    { sens: "Merci", texte: "Tack", prono: "tak" },
    { sens: "Combien ça coûte ?", texte: "Hur mycket kostar det?", prono: "hur mukket kostar dé ?" },
    { sens: "Où sont les toilettes ?", texte: "Var är toaletten?", prono: "var èr toa-lètèn ?" },
    { sens: "Je suis perdu(e)", texte: "Jag har gått vilse", prono: "yag har got vilsé" },
    { sens: "Au secours !", texte: "Hjälp!", prono: "yèlp !" }
  ],
  th: [
    { sens: "Bonjour", texte: "สวัสดี", prono: "sa-wat-dii" },
    { sens: "Merci", texte: "ขอบคุณ", prono: "khop khoun" },
    { sens: "Combien ça coûte ?", texte: "เท่าไหร่", prono: "thao-rai ?" },
    { sens: "Où sont les toilettes ?", texte: "ห้องน้ำอยู่ที่ไหน", prono: "hong nam you thi nai ?" },
    { sens: "Je suis perdu(e)", texte: "ฉันหลงทาง", prono: "chan long thang" },
    { sens: "Au secours !", texte: "ช่วยด้วย", prono: "chouay douay !" }
  ],
  vi: [
    { sens: "Bonjour", texte: "Xin chào", prono: "sin tchao" },
    { sens: "Merci", texte: "Cảm ơn", prono: "kam eun" },
    { sens: "Combien ça coûte ?", texte: "Bao nhiêu tiền?", prono: "bao nhiéou tiên ?" },
    { sens: "Où sont les toilettes ?", texte: "Nhà vệ sinh ở đâu?", prono: "gnha vé sinh eu dâu ?" },
    { sens: "Je suis perdu(e)", texte: "Tôi bị lạc", prono: "toï bi lak" },
    { sens: "Au secours !", texte: "Cứu tôi!", prono: "kiou toï !" }
  ],
  "zh-CN": [
    { sens: "Bonjour", texte: "你好", prono: "ni hao" },
    { sens: "Merci", texte: "谢谢", prono: "xié xié" },
    { sens: "Combien ça coûte ?", texte: "多少钱？", prono: "touo chao tchién ?" },
    { sens: "Où sont les toilettes ?", texte: "厕所在哪里？", prono: "tsé souo zaï na li ?" },
    { sens: "Je suis perdu(e)", texte: "我迷路了", prono: "ouo mi lou leu" },
    { sens: "Au secours !", texte: "救命！", prono: "tsiou ming !" }
  ],
  ja: [
    { sens: "Bonjour", texte: "こんにちは", prono: "kon-ni-tchi-wa" },
    { sens: "Merci", texte: "ありがとう", prono: "a-ri-ga-tô" },
    { sens: "Combien ça coûte ?", texte: "いくらですか", prono: "i-ku-ra dess-ka ?" },
    { sens: "Où sont les toilettes ?", texte: "トイレはどこですか", prono: "toi-ré wa do-ko dess-ka ?" },
    { sens: "Je suis perdu(e)", texte: "道に迷いました", prono: "mi-tchi ni mayo-imashita" },
    { sens: "Au secours !", texte: "助けて！", prono: "tas-ké-té !" }
  ],
  ko: [
    { sens: "Bonjour", texte: "안녕하세요", prono: "an-nyong-ha-sé-yo" },
    { sens: "Merci", texte: "감사합니다", prono: "kam-sa-ham-ni-da" },
    { sens: "Combien ça coûte ?", texte: "얼마예요?", prono: "eol-ma-yé-yo ?" },
    { sens: "Où sont les toilettes ?", texte: "화장실 어디예요?", prono: "hwa-jang-sil eo-di-yé-yo ?" },
    { sens: "Je suis perdu(e)", texte: "길을 잃었어요", prono: "ki-reul i-reu-sso-yo" },
    { sens: "Au secours !", texte: "도와주세요!", prono: "to-wa-tchou-sé-yo !" }
  ]
};
