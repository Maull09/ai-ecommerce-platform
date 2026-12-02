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
