import prisma from "../config/prisma-client.ts";

// Free images and plant books from Wikimedia Commons (open licences, no API key).
const T = "https://thumb.wikimedia.org/wikipedia/commons/thumb";
const U = "https://upload.wikimedia.org/wikipedia/commons";
const INDOOR_PDF = `${U}/f/fb/Indoor_gardening_%28IA_cu31924002817702%29.pdf`;
const BUTTERFLY_PDF = `${U}/0/03/Butterfly_Gardening_in_India_by_Dr._Raju_Kasambe.pdf`;
const CALIFORNIA_PDF = `${U}/7/7d/California_gardening_%28IA_californiagarden1929germ%29.pdf`;

const MEDIA: Record<string, { coverUrl: string; pdfUrl?: string }> = {
  "Monstera Deliciosa": { coverUrl: `${T}/2/2e/Monstera_deliciosa2.jpg/500px-Monstera_deliciosa2.jpg`, pdfUrl: INDOOR_PDF },
  "Ficus Lyrata": { coverUrl: `${T}/8/84/Starr_031108-0130_Ficus_lyrata.jpg/500px-Starr_031108-0130_Ficus_lyrata.jpg`, pdfUrl: INDOOR_PDF },
  "Red-Eared Slider": { coverUrl: `${T}/9/96/RedEaredSlider05.jpg/500px-RedEaredSlider05.jpg` },
  "Amanita Muscaria": { coverUrl: `${T}/7/71/Amanita_muscaria_Aberystwyth_2023.jpg/500px-Amanita_muscaria_Aberystwyth_2023.jpg` },
  "Amethyst Geode": { coverUrl: `${T}/6/60/Geode_inside_outside.jpg/500px-Geode_inside_outside.jpg` },
  "Antique Brass Compass": { coverUrl: `${T}/8/8e/2016_Busola.JPG/500px-2016_Busola.JPG` },
  "Holy Basil (Tulsi)": { coverUrl: `${T}/0/01/Tulsi_or_Tulasi_Holy_basil.jpg/500px-Tulsi_or_Tulasi_Holy_basil.jpg`, pdfUrl: BUTTERFLY_PDF },
  "Heirloom Tomato Seeds": { coverUrl: `${T}/4/48/Capay_heirloom_tomatoes_at_Slow_Food_Nation.jpg/500px-Capay_heirloom_tomatoes_at_Slow_Food_Nation.jpg`, pdfUrl: CALIFORNIA_PDF },
  "Mysterious Glowing Spore": { coverUrl: `${T}/0/01/Mycena_chlorophos.jpg/500px-Mycena_chlorophos.jpg` },
};

const specimens = [
  { title: "Monstera Deliciosa", scientificName: "Monstera deliciosa", cultivator: "Nature", nursery: "Tropical Nursery", accessionNumber: "9780000000001", kind: ["FLORA"] },
  { title: "Ficus Lyrata", scientificName: "Ficus lyrata", cultivator: "Nature", nursery: "Indoor Nursery", accessionNumber: "9780000000002", kind: ["FLORA"] },
  { title: "Red-Eared Slider", scientificName: "Trachemys scripta elegans", cultivator: "Nature", nursery: "Aquatic Habitat", accessionNumber: "9780000000004", kind: ["FAUNA"] },
  { title: "Amanita Muscaria", scientificName: "Amanita muscaria", cultivator: "Nature", nursery: "Forest Floor", accessionNumber: "9780000000007", kind: ["FUNGUS"] },
  { title: "Amethyst Geode", cultivator: "Earth", nursery: "Mineral Deposits", accessionNumber: "9780000000009", kind: ["MINERAL"] },
  { title: "Antique Brass Compass", cultivator: "Artisan", nursery: "Vintage Artifacts", accessionNumber: "9780000000011", kind: ["ARTIFACT"] },
  { title: "Holy Basil (Tulsi)", scientificName: "Ocimum tenuiflorum", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000013", kind: ["HERB"] },
  { title: "Heirloom Tomato Seeds", scientificName: "Solanum lycopersicum", cultivator: "Nature", nursery: "Seed Vault", accessionNumber: "9780000000015", kind: ["SEED"] },
  { title: "Mysterious Glowing Spore", scientificName: "Mycena chlorophos", cultivator: "Unknown", nursery: "Deep Cave", accessionNumber: "9780000000017", kind: ["UNKNOWN"] },
];

async function main() {
  for (const b of specimens) {
    // @ts-ignore
    await prisma.specimen.upsert({
      where: { accessionNumber: b.accessionNumber },
      update: {},
      create: {
        title: b.title, cultivator: b.cultivator, nursery: b.nursery, accessionNumber: b.accessionNumber,
        kind: b.kind as any, scientificName: (b as any).scientificName ?? null, totalStock: 5, availableStock: 5,
        coverUrl: MEDIA[b.title]?.coverUrl ?? null,
        pdfUrl: MEDIA[b.title]?.pdfUrl ?? null,
      },
    });
    console.log(`Seeded: ${b.title}`);
  }
  console.log(`Done. Seeded ${specimens.length} specimens.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
