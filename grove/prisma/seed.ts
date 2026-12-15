import prisma from "../config/prisma-client.ts";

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
        coverUrl: `https://covers.openlibrary.org/b/isbn/${b.accessionNumber}-M.jpg`,
      },
    });
    console.log(`Seeded: ${b.title}`);
  }
  console.log(`Done. Seeded ${specimens.length} specimens.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
