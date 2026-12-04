INSERT INTO variants(product_code,sku,name,category,color,specs,image,cents,available,published) VALUES
('ridgeline','summit-navy','Ridgeline Rolltop','Packs','Midnight blue','20 L · Waterproof shell · 15-inch laptop sleeve','/gear/summit.jpg',8900,20,true),
('ridgeline','summit-large','Ridgeline Rolltop','Packs','Midnight blue','28 L · Waterproof shell · 16-inch laptop sleeve','/gear/summit.jpg',10900,12,true),
('mesa','canteen-rust','Mesa Canteen','Hydration','Burnt sienna','1 L · Stainless steel · Double wall','/gear/canteen.jpg',3400,32,true),
('traverse','sling-moss','Traverse Sling','Accessories','Moss green','3 L · Ripstop nylon · Adjustable strap','/gear/sling.jpg',4900,17,true),
('mesa','mesa-rust-500','Mesa Canteen','Hydration','Burnt sienna','500 ml · Stainless steel · Double wall','/gear/canteen.jpg',2400,38,true),
('mesa','mesa-rust-750','Mesa Canteen','Hydration','Burnt sienna','750 ml · Stainless steel · Double wall','/gear/canteen.jpg',2900,24,true),
('traverse','traverse-moss-5','Traverse Sling','Accessories','Moss green','5 L · Ripstop nylon · Padded tablet pocket','/gear/sling.jpg',5900,8,true),
('switchback','switchback-ochre-16','Switchback Daypack','Packs','Ochre yellow','16 L · Mesh bottle pockets · 360 g','/gear/switchback.jpg',5400,21,true),
('switchback','switchback-ochre-24','Switchback Daypack','Packs','Ochre yellow','24 L · Mesh bottle pockets · Hydration sleeve · 510 g','/gear/switchback.jpg',6900,14,true),
('juniper','juniper-forest-2p','Juniper Dome Tent','Shelter','Forest green','2-person · Three-season · Rainfly included · 2.1 kg','/gear/juniper.jpg',14900,9,true),
('juniper','juniper-forest-3p','Juniper Dome Tent','Shelter','Forest green','3-person · Three-season · Rainfly included · 2.7 kg','/gear/juniper.jpg',18900,4,true),
('ember','ember-cream-350','Ember Camp Mug','Camp kitchen','Speckled cream','350 ml · Enamel-coated steel · 110 g','/gear/ember.jpg',1400,40,true),
('ember','ember-cream-500','Ember Camp Mug','Camp kitchen','Speckled cream','500 ml · Enamel-coated steel · 150 g','/gear/ember.jpg',1800,27,true),
('beacon','beacon-charcoal-200','Beacon Camp Lantern','Lighting','Charcoal gray','200 lumens · USB-C rechargeable · 6 hours on high','/gear/beacon.jpg',3200,18,true),
('beacon','beacon-charcoal-400','Beacon Camp Lantern','Lighting','Charcoal gray','400 lumens · USB-C rechargeable · 8 hours on high','/gear/beacon.jpg',4600,7,true)
ON CONFLICT DO NOTHING;

INSERT INTO variants(product_code,sku,name,category,color,specs,image,cents,available,published,release_date)
VALUES ('switchback','switchback-ochre-32','Switchback Daypack','Packs','Ochre yellow','32 L · Hydration sleeve · Extended back panel','/gear/switchback.jpg',8200,12,true,CURRENT_DATE+30)
ON CONFLICT DO NOTHING;

UPDATE variants SET gallery='[{"image":"/gear/ridgeline-interior.jpg","label":"Interior compartments"},{"image":"/gear/ridgeline-strap.jpg","label":"Shoulder strap adjustment"},{"image":"/gear/ridgeline-sleeve.jpg","label":"Padded laptop sleeve"}]' WHERE sku IN ('summit-navy','summit-large') AND gallery='[]';

INSERT INTO fit_guides(sku,torso_min_cm,torso_max_cm) VALUES
('summit-navy',40,48), ('summit-large',45,54),
('switchback-ochre-16',38,46), ('switchback-ochre-24',42,52)
ON CONFLICT DO NOTHING;

INSERT INTO variants(product_code,sku,name,category,color,specs,image,cents,available,published) VALUES
('talus','talus-105','Talus Trekking Poles','Trail tools','Graphite','85–105 cm · Cork grips · Telescoping shafts','/gear/talus.jpg',5900,18,true),
('talus','talus-130','Talus Trekking Poles','Trail tools','Graphite','100–130 cm · Cork grips · Telescoping shafts','/gear/talus.jpg',6500,22,true),
('alder','alder-1l','Alder Cook Pot','Camp kitchen','Brushed silver','1 L · Folding wire handles · Aluminum lid','/gear/alder.jpg',3200,26,true),
('alder','alder-16l','Alder Cook Pot','Camp kitchen','Brushed silver','1.6 L · Folding wire handles · Aluminum lid','/gear/alder.jpg',3900,18,true),
('bracken','bracken-regular','Bracken Sleeping Bag','Sleep systems','Rust orange','180 cm · Down fill · Mummy cut · 5 °C comfort','/gear/bracken.jpg',11900,12,true),
('bracken','bracken-long','Bracken Sleeping Bag','Sleep systems','Rust orange','195 cm · Down fill · Mummy cut · 5 °C comfort','/gear/bracken.jpg',12900,7,true),
('fern','fern-short','Fern Folding Mat','Sleep systems','Moss green','120 cm · Closed-cell foam · Accordion fold','/gear/fern.jpg',2100,30,true),
('fern','fern-long','Fern Folding Mat','Sleep systems','Moss green','185 cm · Closed-cell foam · Accordion fold','/gear/fern.jpg',3200,24,true),
('drift','drift-small','Drift Camp Pillow','Sleep systems','Lagoon teal','35 × 24 cm · Inflatable · Curved neck support','/gear/drift.jpg',1900,29,true),
('drift','drift-large','Drift Camp Pillow','Sleep systems','Lagoon teal','45 × 30 cm · Inflatable · Curved neck support','/gear/drift.jpg',2400,16,true),
('kestrel','kestrel-5l','Kestrel Dry Bag','Accessories','Mustard yellow','5 L · Roll-top closure · Taped seams','/gear/kestrel.jpg',1800,35,true),
('kestrel','kestrel-10l','Kestrel Dry Bag','Accessories','Mustard yellow','10 L · Roll-top closure · Taped seams','/gear/kestrel.jpg',2300,23,true),
('kestrel','kestrel-20l','Kestrel Dry Bag','Accessories','Mustard yellow','20 L · Roll-top closure · Taped seams','/gear/kestrel.jpg',2900,15,true),
('aspen','aspen-low','Aspen Trail Stool','Camp furniture','Pine green','35 cm seat height · Folding tripod · Woven seat','/gear/aspen.jpg',2900,18,true),
('aspen','aspen-tall','Aspen Trail Stool','Camp furniture','Pine green','45 cm seat height · Folding tripod · Woven seat','/gear/aspen.jpg',3600,9,true),
('flint','flint-250','Flint Headlamp','Lighting','Charcoal gray','250 lumens · Adjustable headband · Tilt adjustment','/gear/flint.jpg',2700,24,true),
('flint','flint-450','Flint Headlamp','Lighting','Charcoal gray','450 lumens · Adjustable headband · Tilt adjustment','/gear/flint.jpg',4200,12,true),
('birch','birch-08l','Birch Trail Kettle','Camp kitchen','Stainless silver','800 ml · Swing handle · Short pour spout','/gear/birch.jpg',3500,14,true),
('birch','birch-12l','Birch Trail Kettle','Camp kitchen','Stainless silver','1.2 L · Swing handle · Short pour spout','/gear/birch.jpg',4300,11,true),
('grove','grove-sm','Grove Merino Beanie','Apparel','Burgundy','52–56 cm · Merino wool · Ribbed fold-up cuff','/gear/grove.jpg',2600,28,true),
('grove','grove-lg','Grove Merino Beanie','Apparel','Burgundy','57–61 cm · Merino wool · Ribbed fold-up cuff','/gear/grove.jpg',2600,20,true),
('delta','delta-hand','Delta Camp Towel','Accessories','Ochre','40 × 60 cm · Microfiber · Quick drying','/gear/delta.jpg',1600,32,true),
('delta','delta-bath','Delta Camp Towel','Accessories','Ochre','70 × 120 cm · Microfiber · Quick drying','/gear/delta.jpg',2500,21,true),
('northline','northline-compact','Northline Baseplate Compass','Trail tools','Clear','8 cm baseplate · Rotating bezel · Neck lanyard','/gear/northline.jpg',2400,16,true),
('northline','northline-map','Northline Baseplate Compass','Trail tools','Clear','11 cm baseplate · Rotating bezel · Neck lanyard','/gear/northline.jpg',2900,10,true),
('sierra','sierra-single','Sierra Trail Hammock','Shelter','Slate blue','140 cm width · Gathered ends · Ripstop nylon','/gear/sierra.jpg',4900,15,true),
('sierra','sierra-double','Sierra Trail Hammock','Shelter','Slate blue','190 cm width · Gathered ends · Ripstop nylon','/gear/sierra.jpg',6400,8,true),
('rill','rill-500','Rill Folding Bowl','Camp kitchen','Sage green','500 ml · Food-grade silicone · Collapsible walls','/gear/rill.jpg',1700,30,true),
('rill','rill-800','Rill Folding Bowl','Camp kitchen','Sage green','800 ml · Food-grade silicone · Collapsible walls','/gear/rill.jpg',2100,19,true),
('larch','larch-19','Larch Titanium Spork','Camp kitchen','Titanium gray','19 cm · Long handle · One-piece titanium','/gear/larch.jpg',1500,36,true),
('larch','larch-22','Larch Titanium Spork','Camp kitchen','Titanium gray','22 cm · Long handle · One-piece titanium','/gear/larch.jpg',1800,24,true),
('timber','timber-four','Timber Tool Roll','Accessories','Canvas tan','4 pockets · Cotton canvas · Tie closure','/gear/timber.jpg',2800,16,true),
('timber','timber-six','Timber Tool Roll','Accessories','Canvas tan','6 pockets · Cotton canvas · Tie closure','/gear/timber.jpg',3400,12,true)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO bundles VALUES ('overnight','Overnight camp kit'),('cookset','Trail cooking kit') ON CONFLICT DO NOTHING;
INSERT INTO bundle_items VALUES
('overnight','juniper-forest-2p',1),('overnight','beacon-charcoal-200',1),
('cookset','alder-1l',1),('cookset','ember-cream-350',2),('cookset','larch-19',2)
ON CONFLICT DO NOTHING;

-- Fixed offer IDs keep the first sale window and any later staff cancellation intact.
INSERT INTO sale_offers(id,sku,kind,percent,starts_at,ends_at) VALUES
('85a42f54-265b-4075-97a1-419325d0c000','rill-500','discount',10,now(),NULL),
('85a42f54-265b-4075-97a1-419325d0c001','kestrel-10l','flash',20,now(),now()+interval '48 hours')
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_descriptions(product_code,description) VALUES
('ridgeline','A rolltop pack with a waterproof shell and a dedicated sleeve for a laptop.'),
('mesa','A double-wall stainless steel bottle for water breaks on the trail.'),
('traverse','A ripstop sling for keeping small essentials close on the move.'),
('switchback','A daypack for shorter outings, with a choice of capacities to suit your load.'),
('juniper','A three-season dome tent with an included rainfly for overnight trips.'),
('ember','An enamel-coated steel mug for coffee at camp.'),
('beacon','A rechargeable camp lantern for lighting a table or tent.'),
('talus','Telescoping walking poles with cork grips for the trail.'),
('alder','A lidded cooking pot with wire handles that fold away for packing.'),
('bracken','A down-filled sleeping bag with a close-fitting mummy cut.'),
('fern','An accordion-fold foam mat that unfolds into a sleeping surface.'),
('drift','A camp pillow with a curved profile to support the neck.'),
('kestrel','A roll-top dry bag with taped seams to protect gear in wet conditions.'),
('aspen','A woven camp seat that folds onto a compact tripod frame.'),
('flint','A hands-free trail light with an adjustable beam angle and headband.'),
('birch','A camp kettle with a swing handle and a short spout for pouring.'),
('grove','A ribbed merino beanie with a fold-up cuff.'),
('delta','A quick-drying microfiber towel for washing up at camp.'),
('northline','A clear baseplate compass with a rotating bezel for map reading.'),
('sierra','A ripstop hammock with gathered ends for resting at camp.'),
('rill','A silicone camp bowl that folds flat to fit alongside your cookware.'),
('larch','A long-handled titanium spork made from a single piece of metal.'),
('timber','A canvas tool roll with separate pockets and a tie closure.')
ON CONFLICT DO NOTHING;
