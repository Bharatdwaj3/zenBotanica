-- AlterTable
ALTER TABLE "specimen" ADD COLUMN "tribe" TEXT,
ADD COLUMN "crossTribes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Fill the tribes. A row is only touched when its id AND scientific name both match.
UPDATE "specimen" AS s SET "tribe" = v.t, "crossTribes" = v.c::TEXT[]
FROM (VALUES
  (3, 'Monstera deliciosa', 'urban_plant_bro', '{}'),
  (4, 'Ficus lyrata', 'urban_plant_bro', '{}'),
  (12, 'Dracaena trifasciata', 'urban_plant_bro', '{}'),
  (13, 'Aloe vera', 'urban_plant_bro', '{rural_food_forest}'),
  (14, 'Spathiphyllum wallisii', 'urban_plant_bro', '{}'),
  (16, 'Chlorophytum comosum', 'urban_plant_bro', '{}'),
  (17, 'Ficus elastica', 'urban_plant_bro', '{}'),
  (18, 'Strelitzia reginae', 'urban_plant_bro', '{}'),
  (21, 'Dypsis lutescens', 'urban_plant_bro', '{}'),
  (10, 'Solanum lycopersicum', 'urban_permaculture', '{}'),
  (27, 'Mentha spicata', 'urban_permaculture', '{}'),
  (30, 'Salvia rosmarinus', 'urban_permaculture', '{}'),
  (33, 'Tagetes erecta', 'urban_permaculture', '{}'),
  (34, 'Capsicum annuum', 'urban_permaculture', '{urban_plant_bro}'),
  (35, 'Helianthus annuus', 'urban_permaculture', '{}'),
  (36, 'Coriandrum sativum', 'urban_permaculture', '{}'),
  (41, 'Pleurotus ostreatus', 'urban_permaculture', '{}'),
  (42, 'Lentinula edodes', 'urban_permaculture', '{}'),
  (9, 'Ocimum tenuiflorum', 'rural_food_forest', '{urban_permaculture}'),
  (20, 'Phyllostachys aurea', 'rural_food_forest', '{}'),
  (28, 'Murraya koenigii', 'rural_food_forest', '{}'),
  (29, 'Cymbopogon citratus', 'rural_food_forest', '{}'),
  (31, 'Azadirachta indica', 'rural_food_forest', '{}'),
  (32, 'Curcuma longa', 'rural_food_forest', '{}'),
  (15, 'Crassula ovata', 'bonsai_flower', '{urban_plant_bro}'),
  (19, 'Nelumbo nucifera', 'bonsai_flower', '{}'),
  (22, 'Jasminum sambac', 'bonsai_flower', '{}'),
  (23, 'Hibiscus rosa-sinensis', 'bonsai_flower', '{}'),
  (24, 'Bougainvillea glabra', 'bonsai_flower', '{}'),
  (25, 'Ficus benghalensis', 'bonsai_flower', '{rural_food_forest}'),
  (26, 'Juniperus chinensis', 'bonsai_flower', '{}'),
  (6, 'Amanita muscaria', 'wild_mycology_lore', '{}'),
  (11, 'Mycena chlorophos', 'wild_mycology_lore', '{}'),
  (43, 'Cantharellus cibarius', 'wild_mycology_lore', '{}')
) AS v(id, sci, t, c)
WHERE s."id" = v.id AND s."scientificName" = v.sci;
