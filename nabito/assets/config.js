// Nastavení Nabita. Upravuj tady, nikde jinde.
window.NABITO_CONFIG = {
  // Sazby náhrady za 1 kWh elektřiny podle vyhlášky o cestovních náhradách (Kč/kWh).
  // Každý leden doplň novou hodnotu z nové vyhlášky MPSV.
  rates: {
    2026: 7.20
  },

  // E-mail, kam mají chodit žádosti o přístup z úvodní stránky.
  // Když zůstane prázdný, žádost se jen uloží v prohlížeči návštěvníka.
  contactEmail: "",

  // Volitelně adresa formuláře (např. Formspree), který žádosti pošle za tebe.
  // Příklad: "https://formspree.io/f/xxxxxxx"
  formEndpoint: ""
};
