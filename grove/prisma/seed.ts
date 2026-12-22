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
  "Snake Plant": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Sansevieria_trifasciata_%2836268%29.jpg/500px-Sansevieria_trifasciata_%2836268%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Aloe Vera": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Aloe_vera_Lanzarote.jpg/500px-Aloe_vera_Lanzarote.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Peace Lily": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Peace_lily_-_2.jpg/500px-Peace_lily_-_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Jade Plant": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Among_the_branches_of_a_potted_jade_plant.jpg/500px-Among_the_branches_of_a_potted_jade_plant.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Spider Plant": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Chlorophytum_comosum%2C_flores.jpg/500px-Chlorophytum_comosum%2C_flores.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Rubber Plant": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Ficus_November_2008-1.jpg/500px-Ficus_November_2008-1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Bird of Paradise": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Strelitzia_larger.jpg/500px-Strelitzia_larger.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Sacred Lotus": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Nelumno_nucifera_open_flower_-_botanic_garden_adelaide2.jpg/500px-Nelumno_nucifera_open_flower_-_botanic_garden_adelaide2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Golden Bamboo": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Phyllostachys_aurea_145930806.jpg/500px-Phyllostachys_aurea_145930806.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Areca Palm": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Dypsis_lutescens_-_areca_palm.jpg/500px-Dypsis_lutescens_-_areca_palm.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Arabian Jasmine": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Jasminum_sambac_Flower.jpg/500px-Jasminum_sambac_Flower.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Hibiscus": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Hibiscus_petal.jpg/500px-Hibiscus_petal.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Bougainvillea": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Bougainvillea_glabra%E2%80%93IMG_5969.jpg/500px-Bougainvillea_glabra%E2%80%93IMG_5969.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Banyan Tree": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/Ficus_benghalensis_Indian_banyan_with_fruits_JEG2976.jpg/500px-Ficus_benghalensis_Indian_banyan_with_fruits_JEG2976.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Chinese Juniper Bonsai": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Juniperus_chinensis_bonsai_kz1.jpg/500px-Juniperus_chinensis_bonsai_kz1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Mint": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/00_1984_Gr%C3%BCne_Minze_%28Mentha_Spicata%29_-_Schmetterling_%28Weissling%29.jpg/500px-00_1984_Gr%C3%BCne_Minze_%28Mentha_Spicata%29_-_Schmetterling_%28Weissling%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Curry Leaf": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Murraya_koenigii_leaves_-_curry_leaves.jpg/500px-Murraya_koenigii_leaves_-_curry_leaves.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Lemongrass": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Cymbopogon_citratus_%28lemongrass%29%2C_dense_clump_of_long%2C_narrow_leaves_on_a_slope_%28SaatPilot%29.jpg/500px-Cymbopogon_citratus_%28lemongrass%29%2C_dense_clump_of_long%2C_narrow_leaves_on_a_slope_%28SaatPilot%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Rosemary": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Rosmarinus_officinalis133095382.jpg/500px-Rosmarinus_officinalis133095382.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Neem": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Neem_%28Azadirachta_indica%29_in_Hyderabad_W_IMG_6976.jpg/500px-Neem_%28Azadirachta_indica%29_in_Hyderabad_W_IMG_6976.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Turmeric": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Curcuma_longa_roots.jpg/500px-Curcuma_longa_roots.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Marigold Seeds": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Marigold_seed_collection_in_California.jpg/500px-Marigold_seed_collection_in_California.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Chilli Seeds": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Chili_pepper_seeds.jpg/500px-Chili_pepper_seeds.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Sunflower Seeds": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Sunflower_%28Helianthus_annuus%29_seeds.jpg/500px-Sunflower_%28Helianthus_annuus%29_seeds.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Coriander Seeds": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Coriander_Seeds.jpg/500px-Coriander_Seeds.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Monarch Butterfly": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Monarch_caterpillar_%2823229%29.jpg/500px-Monarch_caterpillar_%2823229%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Honey Bee": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Apis_mellifera_-_Melilotus_albus_-_Keila.jpg/500px-Apis_mellifera_-_Melilotus_albus_-_Keila.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Indian Peafowl": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Feather_of_male_Pavo_cristatus_%28Indian_peafowl%29.jpg/500px-Feather_of_male_Pavo_cristatus_%28Indian_peafowl%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Seven-Spot Ladybird": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Coccinella_septempunctata_Luc_Viatour.JPG/500px-Coccinella_septempunctata_Luc_Viatour.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Oyster Mushroom": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Gewone_oesterzwam_%28Pleurotus_ostreatus%29_31-12-2020_%28d.j.b.%29_03.jpg/500px-Gewone_oesterzwam_%28Pleurotus_ostreatus%29_31-12-2020_%28d.j.b.%29_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Shiitake": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Shiitake_%28Lentinula_edodes%29.jpg/500px-Shiitake_%28Lentinula_edodes%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Chanterelle": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Cantharellus_cibarius_2009_G3.jpg/500px-Cantharellus_cibarius_2009_G3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Rose Quartz": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Uncut_Rose_Quartz.jpg/500px-Uncut_Rose_Quartz.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Pyrite": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Pyrite_-_Huanzala_mine%2C_Huallanca%2C_Bolognesi%2C_Ancash%2C_Peru.jpg/500px-Pyrite_-_Huanzala_mine%2C_Huallanca%2C_Bolognesi%2C_Ancash%2C_Peru.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Malachite": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Azurite-malachite-specimen.jpg_Mineral_specimen_featuring_azurite%2C_malachite%2C_and_iron_oxides_%E2%80%94_part_of_the_museum%E2%80%99s_mineral_collection.png/500px-Azurite-malachite-specimen.jpg_Mineral_specimen_featuring_azurite%2C_malachite%2C_and_iron_oxides_%E2%80%94_part_of_the_museum%E2%80%99s_mineral_collection.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Obsidian": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Obsidian_8.jpg/500px-Obsidian_8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Terracotta Pot": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Hanging_terracotta_flower_pots_with_succulents_Arta_Mallorca.jpg/500px-Hanging_terracotta_flower_pots_with_succulents_Arta_Mallorca.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Antique Watering Can": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/MetalwateringcansDec08.jpg/500px-MetalwateringcansDec08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Brass Sundial": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Garden_sundial_MN_2007.JPG/500px-Garden_sundial_MN_2007.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Fossil Fern": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/FossilFernLeavesPennsylvanianOhio.jpg/500px-FossilFernLeavesPennsylvanianOhio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
  "Petrified Wood": { coverUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Polished_slice_of_petrified_wood.jpg/500px-Polished_slice_of_petrified_wood.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail" },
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
  { title: "Snake Plant", scientificName: "Dracaena trifasciata", cultivator: "Nature", nursery: "Indoor Nursery", accessionNumber: "9780000000101", kind: ["FLORA"], totalStock: 5 },
  { title: "Aloe Vera", scientificName: "Aloe vera", cultivator: "Nature", nursery: "Succulent House", accessionNumber: "9780000000102", kind: ["FLORA"], totalStock: 5 },
  { title: "Peace Lily", scientificName: "Spathiphyllum wallisii", cultivator: "Nature", nursery: "Indoor Nursery", accessionNumber: "9780000000103", kind: ["FLORA"], totalStock: 5 },
  { title: "Jade Plant", scientificName: "Crassula ovata", cultivator: "Nature", nursery: "Succulent House", accessionNumber: "9780000000104", kind: ["FLORA"], totalStock: 5 },
  { title: "Spider Plant", scientificName: "Chlorophytum comosum", cultivator: "Nature", nursery: "Indoor Nursery", accessionNumber: "9780000000105", kind: ["FLORA"], totalStock: 5 },
  { title: "Rubber Plant", scientificName: "Ficus elastica", cultivator: "Nature", nursery: "Tropical Nursery", accessionNumber: "9780000000106", kind: ["FLORA"], totalStock: 5 },
  { title: "Bird of Paradise", scientificName: "Strelitzia reginae", cultivator: "Nature", nursery: "Tropical Nursery", accessionNumber: "9780000000107", kind: ["FLORA"], totalStock: 5 },
  { title: "Sacred Lotus", scientificName: "Nelumbo nucifera", cultivator: "Nature", nursery: "Aquatic Habitat", accessionNumber: "9780000000108", kind: ["FLORA"], totalStock: 5 },
  { title: "Golden Bamboo", scientificName: "Phyllostachys aurea", cultivator: "Nature", nursery: "Bamboo Grove", accessionNumber: "9780000000109", kind: ["FLORA"], totalStock: 5 },
  { title: "Areca Palm", scientificName: "Dypsis lutescens", cultivator: "Nature", nursery: "Tropical Nursery", accessionNumber: "9780000000110", kind: ["FLORA"], totalStock: 5 },
  { title: "Arabian Jasmine", scientificName: "Jasminum sambac", cultivator: "Nature", nursery: "Fragrance Garden", accessionNumber: "9780000000111", kind: ["FLORA"], totalStock: 5 },
  { title: "Hibiscus", scientificName: "Hibiscus rosa-sinensis", cultivator: "Nature", nursery: "Tropical Nursery", accessionNumber: "9780000000112", kind: ["FLORA"], totalStock: 5 },
  { title: "Bougainvillea", scientificName: "Bougainvillea glabra", cultivator: "Nature", nursery: "Sun Terrace", accessionNumber: "9780000000113", kind: ["FLORA"], totalStock: 5 },
  { title: "Banyan Tree", scientificName: "Ficus benghalensis", cultivator: "Nature", nursery: "Old Grove", accessionNumber: "9780000000114", kind: ["FLORA"], totalStock: 5 },
  { title: "Chinese Juniper Bonsai", scientificName: "Juniperus chinensis", cultivator: "Artisan", nursery: "Bonsai Pavilion", accessionNumber: "9780000000115", kind: ["FLORA"], totalStock: 5 },
  { title: "Mint", scientificName: "Mentha spicata", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000116", kind: ["HERB"], totalStock: 5 },
  { title: "Curry Leaf", scientificName: "Murraya koenigii", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000117", kind: ["HERB"], totalStock: 5 },
  { title: "Lemongrass", scientificName: "Cymbopogon citratus", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000118", kind: ["HERB"], totalStock: 5 },
  { title: "Rosemary", scientificName: "Salvia rosmarinus", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000119", kind: ["HERB"], totalStock: 5 },
  { title: "Neem", scientificName: "Azadirachta indica", cultivator: "Nature", nursery: "Old Grove", accessionNumber: "9780000000120", kind: ["HERB"], totalStock: 5 },
  { title: "Turmeric", scientificName: "Curcuma longa", cultivator: "Nature", nursery: "Herbal Garden", accessionNumber: "9780000000121", kind: ["HERB"], totalStock: 5 },
  { title: "Marigold Seeds", scientificName: "Tagetes erecta", cultivator: "Nature", nursery: "Seed Vault", accessionNumber: "9780000000122", kind: ["SEED"], totalStock: 5 },
  { title: "Chilli Seeds", scientificName: "Capsicum annuum", cultivator: "Nature", nursery: "Seed Vault", accessionNumber: "9780000000123", kind: ["SEED"], totalStock: 5 },
  { title: "Sunflower Seeds", scientificName: "Helianthus annuus", cultivator: "Nature", nursery: "Seed Vault", accessionNumber: "9780000000124", kind: ["SEED"], totalStock: 5 },
  { title: "Coriander Seeds", scientificName: "Coriandrum sativum", cultivator: "Nature", nursery: "Seed Vault", accessionNumber: "9780000000125", kind: ["SEED"], totalStock: 5 },
  { title: "Monarch Butterfly", scientificName: "Danaus plexippus", cultivator: "Nature", nursery: "Butterfly Meadow", accessionNumber: "9780000000126", kind: ["FAUNA"], totalStock: 5 },
  { title: "Honey Bee", scientificName: "Apis mellifera", cultivator: "Nature", nursery: "Apiary", accessionNumber: "9780000000127", kind: ["FAUNA"], totalStock: 5 },
  { title: "Indian Peafowl", scientificName: "Pavo cristatus", cultivator: "Nature", nursery: "Old Grove", accessionNumber: "9780000000128", kind: ["FAUNA"], totalStock: 5 },
  { title: "Seven-Spot Ladybird", scientificName: "Coccinella septempunctata", cultivator: "Nature", nursery: "Kitchen Garden", accessionNumber: "9780000000129", kind: ["FAUNA"], totalStock: 5 },
  { title: "Oyster Mushroom", scientificName: "Pleurotus ostreatus", cultivator: "Nature", nursery: "Forest Floor", accessionNumber: "9780000000130", kind: ["FUNGUS"], totalStock: 5 },
  { title: "Shiitake", scientificName: "Lentinula edodes", cultivator: "Nature", nursery: "Forest Floor", accessionNumber: "9780000000131", kind: ["FUNGUS"], totalStock: 5 },
  { title: "Chanterelle", scientificName: "Cantharellus cibarius", cultivator: "Nature", nursery: "Forest Floor", accessionNumber: "9780000000132", kind: ["FUNGUS"], totalStock: 5 },
  { title: "Rose Quartz", cultivator: "Earth", nursery: "Mineral Deposits", accessionNumber: "9780000000133", kind: ["MINERAL"], totalStock: 5 },
  { title: "Pyrite", cultivator: "Earth", nursery: "Mineral Deposits", accessionNumber: "9780000000134", kind: ["MINERAL"], totalStock: 5 },
  { title: "Malachite", cultivator: "Earth", nursery: "Mineral Deposits", accessionNumber: "9780000000135", kind: ["MINERAL"], totalStock: 5 },
  { title: "Obsidian", cultivator: "Earth", nursery: "Mineral Deposits", accessionNumber: "9780000000136", kind: ["MINERAL"], totalStock: 5 },
  { title: "Terracotta Pot", cultivator: "Artisan", nursery: "Vintage Artifacts", accessionNumber: "9780000000137", kind: ["ARTIFACT"], totalStock: 5 },
  { title: "Antique Watering Can", cultivator: "Artisan", nursery: "Vintage Artifacts", accessionNumber: "9780000000138", kind: ["ARTIFACT"], totalStock: 5 },
  { title: "Brass Sundial", cultivator: "Artisan", nursery: "Vintage Artifacts", accessionNumber: "9780000000139", kind: ["ARTIFACT"], totalStock: 5 },
  { title: "Fossil Fern", cultivator: "Unknown", nursery: "Deep Cave", accessionNumber: "9780000000140", kind: ["UNKNOWN"], totalStock: 5 },
  { title: "Petrified Wood", cultivator: "Unknown", nursery: "Deep Cave", accessionNumber: "9780000000141", kind: ["UNKNOWN"], totalStock: 5 },
];

async function main() {
  for (const b of specimens) {
    // @ts-ignore
    await prisma.specimen.upsert({
      where: { accessionNumber: b.accessionNumber },
      update: {},
      create: {
        title: b.title, cultivator: b.cultivator, nursery: b.nursery, accessionNumber: b.accessionNumber,
        kind: b.kind as any, scientificName: (b as any).scientificName ?? null, totalStock: (b as any).totalStock ?? 5, availableStock: (b as any).totalStock ?? 5,
        description: (b as any).description ?? null,
        coverUrl: MEDIA[b.title]?.coverUrl ?? null,
        pdfUrl: MEDIA[b.title]?.pdfUrl ?? null,
      },
    });
    console.log(`Seeded: ${b.title}`);
  }
  console.log(`Done. Seeded ${specimens.length} specimens.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
