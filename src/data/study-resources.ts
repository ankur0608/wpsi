type Language = "Gujarati" | "English";
type Format = "PDF" | "Ebook" | "Physical";

export type Book = { kind: "book"; id: string; title: string; gujaratiTitle: string; subject: string; language: Language; format: Format; price: number; listPrice: number; description: string; color: string; icon: string; exams: string; pages: number };
export type Bundle = { kind: "bundle"; id: string; title: string; items: string[]; price: number; description: string };
export type Resource = Book | Bundle;

type BookRow = [id: string, title: string, gujaratiTitle: string, subject: string, language: Language, format: Format, price: number, listPrice: number, description: string, color: string, icon: string, exams: string, pages: number];
const bookRows: BookRow[] = [
  ["b1","Gujarat GK: Quick Revision","ગુજરાત સામાન્ય જ્ઞાન","Gujarat GK","Gujarati","PDF",0,0,"A compact guide to Gujarat geography, culture and history.","#0b766e","map","GPSC · GSSSB · Police",24],
  ["b2","Indian Polity: Visual Notes","ભારતીય બંધારણ","Polity","English","Ebook",99,149,"Constitutional concepts, diagrams and high-yield facts.","#294ab0","bank","GPSC · SSC",60],
  ["b3","General Science: Everyday GK","સામાન્ય વિજ્ઞાન","Science","Gujarati","Physical",249,299,"Concepts from physics, chemistry and biology.","#7c54a8","atom","GSSSB · Railway",180],
  ["b4","Indian History: Timeline Atlas","ભારતનો ઇતિહાસ","History","English","PDF",79,119,"Ancient to modern history through concise timelines.","#986638","clock","GPSC · SSC",52],
  ["b5","Economy Made Simple","ભારતીય અર્થતંત્ર","Economy","English","Ebook",0,0,"Inflation, money, banking and public finance basics.","#3c6fa6","chart","GPSC · Banking",28],
  ["b6","Gujarat Exam GK Handbook","ગુજરાત પરીક્ષા માર્ગદર્શિકા","Gujarat GK","Gujarati","Physical",349,449,"Subject-wise static GK study companion.","#1e527e","map","GSSSB · Talati",240],
  ["b7","Geography: Maps & Concepts","ભૂગોળ","Geography","Gujarati","PDF",89,129,"Indian geography and physical geography revision.","#117a8b","globe","GPSC · SSC",64],
  ["b8","Computer Knowledge: Essentials","કમ્પ્યુટર જ્ઞાન","Computer","Gujarati","PDF",0,0,"Computer fundamentals and digital literacy.","#4d58a5","computer","GSSSB · Talati",20],
  ["b9","Environment & Ecology Notes","પર્યાવરણ","Environment","English","Ebook",59,89,"Ecosystems, biodiversity and conservation.","#3e865b","leaf","GPSC · UPSC",44],
  ["b10","Indian Constitution Pocket Guide","બંધારણ પોકેટ ગાઇડ","Polity","Gujarati","Physical",199,249,"A portable reference for constitutional articles.","#a76341","bank","GPSC · Police",128],
  ["b11","Art & Culture: Revision Notes","કલા અને સંસ્કૃતિ","Culture","Gujarati","PDF",69,99,"Heritage, architecture, traditions and classical arts.","#9b5274","school","GPSC · GSSSB",48],
  ["b12","Space Science: Visual Primer","અવકાશ વિજ્ઞાન","Science","English","Ebook",0,0,"Explore eclipses, orbits and the solar system.","#263d72","orbit","Railway · SSC",26],
];
export const books: Book[] = bookRows.map(([id, title, gujaratiTitle, subject, language, format, price, listPrice, description, color, icon, exams, pages]) => ({
  kind: "book", id, title, gujaratiTitle, subject, language, format, price, listPrice, description, color, icon, exams, pages,
}));

export const bundles: Bundle[] = [
  {"kind":"bundle","id":"bundle-gk","title":"Gujarat GK starter pack","items":["b1","b6","b8","b11"],"price":379,"description":"Gujarat GK, culture and computer essentials. Includes a physical guide."},
  {"kind":"bundle","id":"bundle-polity","title":"Polity revision combo","items":["b2","b10"],"price":249,"description":"Visual notes plus a pocket guide."},
  {"kind":"bundle","id":"bundle-digital","title":"Digital GK essentials","items":["b2","b4","b7","b9"],"price":249,"description":"Four digital revision guides."},
];

const resourcesById = new Map<string, Resource>([...books, ...bundles].map(resource => [resource.id, resource]));
export const getResource = (id: string) => resourcesById.get(id);
export const memberIds = (resource: Resource) => resource.kind === "bundle" ? resource.items : [resource.id];

export function resourceItems(ids: string[]) {
  return ids.flatMap(id => {
    const item = getResource(id);
    return item && item.kind !== "bundle" ? [item] : [];
  });
}

export const sampleFacts: Record<string, string[]> = {
  "Gujarat GK": ["Gujarat was formed on 1 May 1960.","The Sabarmati flows through Ahmedabad.","Lothal is an important Harappan archaeological site."],
  "Polity": ["Part III of the Constitution contains Fundamental Rights.","An ordinary bill may originate in either House of Parliament.","Article 111 concerns presidential assent to bills."],
  "Science": ["The heart pumps blood through the circulatory system.","A solar eclipse occurs when the Moon passes between the Sun and Earth and its shadow falls on Earth.","Light travels faster than sound in air."],
  "History": ["The Indian National Congress was founded in 1885.","The Dandi March took place in 1930.","India became independent on 15 August 1947."],
  "Economy": ["Inflation is a sustained rise in the general price level.","Inflation reduces purchasing power, other things equal.","GDP measures the value of final goods and services produced within an economy during a period."],
  "Geography": ["The equator divides Earth into northern and southern hemispheres.","Monsoons are characterized by seasonal changes in wind patterns.","The Narmada generally flows westwards."],
  "Computer": ["RAM is volatile memory.","An operating system manages computer resources.","HTTPS uses TLS to protect data in transit."],
  "Environment": ["Producers form the base of most food chains.","Biodiversity includes diversity within species, between species and of ecosystems.","The ozone layer helps absorb harmful ultraviolet radiation."],
  "Culture": ["Garba is associated with Gujarat.","Bharatanatyam is a classical dance form associated with Tamil Nadu.","The Sanchi Stupa is in Madhya Pradesh."],
};
export const gujaratiFacts: Record<string, string[]> = {
  "Gujarat GK": ["ગુજરાત રાજ્યની સ્થાપના ૧ મે ૧૯૬૦ના રોજ થઈ.","સાબરમતી નદી અમદાવાદમાંથી વહે છે.","લોથલ હડપ્પીય સંસ્કૃતિનું મહત્વપૂર્ણ પુરાતત્ત્વીય સ્થળ છે."],
  "Computer": ["RAM અસ્થાયી મેમરી છે.","ઓપરેટિંગ સિસ્ટમ કમ્પ્યુટરના સંસાધનોનું સંચાલન કરે છે.","HTTPS ડેટાના સુરક્ષિત પ્રસારણ માટે TLSનો ઉપયોગ કરે છે."],
  "Polity": ["બંધારણના ભાગ IIIમાં મૂળભૂત અધિકારો છે.","સામાન્ય વિધેયક સંસદના કોઈપણ ગૃહમાં રજૂ થઈ શકે છે.","અનુચ્છેદ ૧૧૧ રાષ્ટ્રપતિની સંમતિ સાથે સંબંધિત છે."],
};
