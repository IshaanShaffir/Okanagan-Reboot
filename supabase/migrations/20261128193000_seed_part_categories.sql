
-- Provides a shared vocabulary for AI part suggestions and buyer search.
-- Average weights are approximate estimates in kilograms for shipping purposes

-- Each row represents one category
-- Example: ('Engine', ARRAY['motor', 'engine assembly', 'long block'], 150.00)
-- 'Engine' = Category name
-- ARRAY['motor', 'engine assembly', 'long block'] = Search synonyms
-- 150.00 = Estimated average weight in kilograms

insert into public.part_categories (name, synonyms, avg_weight_kg)
values

-- Engine and cooling (10)
('Engine', ARRAY['motor', 'engine assembly', 'long block'], 150.00),
('Cylinder Head', ARRAY['engine head', 'cylinder head assembly'], 20.00),
('Intake Manifold', ARRAY['inlet manifold', 'intake'], 5.00),
('Exhaust Manifold', ARRAY['exhaust header', 'headers'], 7.00),
('Radiator', ARRAY['engine radiator', 'coolant radiator'], 6.00),
('Water Pump', ARRAY['coolant pump', 'engine water pump'], 2.00),
('Turbocharger', ARRAY['turbo', 'turbo assembly'], 8.00),
('Fuel Pump', ARRAY['gas pump', 'fuel pump assembly'], 1.50),
('Oil Pan', ARRAY['oil sump', 'engine sump'], 4.00),
('Cooling Fan', ARRAY['radiator fan', 'engine cooling fan'], 3.00),

-- Transmission and drivetrain (5)
('Transmission', ARRAY['gearbox', 'transmission assembly', 'tranny'], 75.00),
('Clutch', ARRAY['clutch kit', 'clutch assembly'], 8.00),
('Differential', ARRAY['diff', 'differential assembly'], 35.00),
('Drive Shaft', ARRAY['driveshaft', 'propeller shaft', 'prop shaft'], 12.00),
('CV Axle', ARRAY['cv shaft', 'half shaft', 'axle shaft'], 7.00),

-- Electrical and lighting (8)
('Alternator', ARRAY['alternator assembly'], 6.00),
('Starter', ARRAY['starter motor', 'engine starter'], 4.00),
('Battery', ARRAY['car battery', '12v battery'], 18.00),
('Headlight', ARRAY['headlamp', 'head light', 'headlight assembly'], 3.00),
('Tail Light', ARRAY['taillight', 'rear light', 'tail lamp'], 2.00),
('Fog Light', ARRAY['fog lamp', 'foglight'], 0.75),
('Engine Control Module', ARRAY['ecu', 'ecm', 'engine computer'], 1.00),
('Wiring Harness', ARRAY['wire harness', 'wiring loom'], 5.00),

-- Exterior and body (10)
('Hood', ARRAY['bonnet', 'engine hood'], 15.00),
('Door', ARRAY['car door', 'front door', 'rear door'], 25.00),
('Fender', ARRAY['front fender', 'wing', 'quarter wing'], 4.00),
('Bumper Cover', ARRAY['bumper', 'front bumper cover', 'rear bumper cover'], 5.00),
('Side Mirror', ARRAY['wing mirror', 'door mirror', 'side view mirror'], 2.00),
('Trunk Lid', ARRAY['boot lid', 'trunk cover', 'deck lid'], 12.00),
('Tailgate', ARRAY['liftgate', 'rear hatch', 'hatch door'], 25.00),
('Grille', ARRAY['grill', 'front grille', 'radiator grille'], 2.00),
('Windshield', ARRAY['windscreen', 'front glass'], 12.00),
('Window Glass', ARRAY['door glass', 'side window', 'side glass'], 5.00),

-- Interior (6)
('Seat', ARRAY['car seat', 'front seat', 'rear seat'], 20.00),
('Steering Wheel', ARRAY['steering wheel assembly'], 3.00),
('Dashboard', ARRAY['dash', 'dashboard assembly'], 15.00),
('Instrument Cluster', ARRAY['gauge cluster', 'speedometer', 'dash cluster'], 2.00),
('Infotainment System', ARRAY['radio', 'stereo', 'head unit', 'navigation unit'], 2.50),
('Centre Console', ARRAY['center console', 'console assembly'], 5.00),

-- Suspension and steering (5)
('Shock Absorber', ARRAY['shock', 'damper'], 3.00),
('Strut', ARRAY['suspension strut', 'strut assembly'], 7.00),
('Control Arm', ARRAY['wishbone', 'a arm', 'suspension arm'], 4.00),
('Steering Rack', ARRAY['rack and pinion', 'steering gear'], 10.00),
('Coil Spring', ARRAY['suspension spring', 'coil'], 3.00),

-- Brakes and wheels (6)
('Brake Caliper', ARRAY['caliper', 'brake caliper assembly'], 4.00),
('Brake Rotor', ARRAY['brake disc', 'brake disk', 'rotor'], 7.00),
('Brake Pads', ARRAY['brake pad', 'disc brake pads'], 1.50),
('Wheel', ARRAY['wheels', 'rim', 'rims', 'alloy wheel', 'steel wheel'], 10.00),
('Tire', ARRAY['tyre', 'tires', 'tyres'], 10.00),
('Wheel Hub', ARRAY['hub assembly', 'wheel bearing', 'hub bearing'], 4.00)

on conflict (name) do update
set
    synonyms = excluded.synonyms,
    avg_weight_kg = excluded.avg_weight_kg;
