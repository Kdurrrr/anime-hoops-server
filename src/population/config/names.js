// Names: a Miami mix (Cuban, Puerto Rican, Dominican, Haitian, Black American, Colombian, Venezuelan,
// Anglo, tourists from everywhere). Surnames are ordinary family names; anything that would land on a
// famous athlete is avoided (FAMOUS_SURNAMES are never used, DENY_FULL is checked). Schools, colleges
// and teams are invented.
export const FIRST = {
  male: ['Tony', 'Dre', 'Ray', 'Marcus', 'Jay', 'Kevin', 'Luis', 'Carlos', 'Javier', 'Alex', 'Danny', 'Mike', 'Chris', 'Andre', 'Jordan', 'Tyrell', 'Malik', 'Isaiah', 'Eddie', 'Manny', 'Rafa', 'Pedro', 'Ernesto', 'Reinier', 'Adrian', 'Kenny', 'Darnell', 'Jean', 'Wesley', 'Ricardo', 'Pierre', 'Stanley', 'Brian', 'Kyle', 'Tyler', 'Diego', 'Mateo', 'Santi', 'Nico', 'Gabe', 'Omar', 'Hector', 'Felix', 'Jimmy', 'Lazaro', 'Yoel', 'Osvaldo', 'Roberto', 'Frankie', 'Vinny', 'Lou', 'Dwayne', 'Terrence', 'Quan', 'Trey', 'Rashad', 'Emmanuel', 'Fritz', 'Junior', 'Yandel', 'Rolando', 'Alexei', 'Dmitri', 'Chad', 'Brett', 'Moises', 'Ivan', 'Rey', 'Cesar', 'Julio', 'Tavo', 'Kendrick', 'Shawn', 'Cedric', 'Benny', 'Mario', 'Ozzie', 'Willy', 'Sammy',
    'Jaylen', 'Amari', 'Jalen', 'Kobe', 'Elijah', 'Josiah', 'Xavier', 'Bryce', 'Cam', 'DJ', 'Zion', 'Nehemiah', 'Ezequiel', 'Yasiel', 'Alejandro', 'Sebastian', 'Joel', 'Christian', 'Jonathan', 'Kervens', 'Wilner', 'Jamal', 'Devonte', 'Keon', 'Tavian', 'Marquis', 'Reggie', 'Greg', 'Steve', 'Paul', 'Andres', 'Fabian', 'Gio', 'Leo', 'Emilio', 'Ramon', 'Orlando', 'Raul', 'Victor', 'Wilfredo', 'Hugo', 'Max', 'Owen', 'Liam', 'Noah', 'Ethan', 'Caleb', 'Darius', 'Khalil', 'Jabari', 'Nasir', 'Tariq', 'Bobby', 'Earl', 'Clyde', 'Herb', 'Sal'],
  female: ['Maria', 'Daniela', 'Keisha', 'Ashley', 'Gabi', 'Yami', 'Jasmine', 'Tasha', 'Nicole', 'Isa', 'Camila', 'Brianna', 'Lina', 'Dayana', 'Monique', 'Vero', 'Kiara', 'Natalia', 'Aaliyah', 'Imani', 'Sofia', 'Valeria', 'Tatiana', 'Shay', 'Destiny', 'Nia', 'Lucia', 'Ariana', 'Mercedes', 'Jordyn', 'Taylor', 'Kayla', 'Esther', 'Nadège', 'Roxanne', 'Gloria'],
};
export const LAST = ['Garcia', 'Rodriguez', 'Hernandez', 'Perez', 'Gonzalez', 'Lopez', 'Martinez', 'Diaz', 'Fernandez', 'Alvarez', 'Ramirez', 'Sanchez', 'Castillo', 'Morales', 'Ortiz', 'Suarez', 'Cabrera', 'Valdes', 'Delgado', 'Reyes', 'Ruiz', 'Vega', 'Mendez', 'Rivera', 'Acosta', 'Figueroa', 'Herrera', 'Pena', 'Soto', 'Torres', 'Marrero', 'Batista', 'Quintana', 'Pineda', 'Echevarria', 'Ferrer',
  'Pierre', 'Joseph', 'Jean-Baptiste', 'Louis', 'Charles', 'Etienne', 'Dorvil', 'Toussaint', 'Celestin', 'Desir', 'Laguerre', 'Moise',
  'Williams', 'Brown', 'Jones', 'Davis', 'Wilson', 'Moore', 'Taylor', 'Thomas', 'White', 'Harris', 'Martin', 'Thompson', 'Robinson', 'Clark', 'Lewis', 'Walker', 'Hall', 'Allen', 'Young', 'King', 'Wright', 'Scott', 'Green', 'Baker', 'Nelson', 'Carter', 'Mitchell', 'Roberts', 'Turner', 'Phillips', 'Campbell', 'Parker', 'Evans', 'Edwards', 'Collins', 'Stewart', 'Morris', 'Murphy', 'Cook', 'Rogers', 'Reed', 'Bell', 'Cooper', 'Ward', 'Cox', 'Howard', 'Brooks', 'Gray', 'Watson', 'Sanders', 'Price', 'Bennett', 'Wood', 'Barnes', 'Ross', 'Henderson', 'Coleman', 'Jenkins', 'Perry', 'Powell', 'Long', 'Patterson', 'Hughes', 'Washington', 'Simmons', 'Foster', 'Bryant-Lee', 'Fowler', 'Gaines', 'Holloway', 'McKinney', 'Pruitt', 'Tillman', 'Whitfield',
  'Novak', 'Kowalski', 'Schmidt', 'Rossi', 'Silva', 'Costa', 'Oliveira', 'Andersson', 'Murray', "O'Brien", 'Kelly', 'Sullivan'];
// never used as surnames: the obvious famous ones (basketball and otherwise)
export const FAMOUS_SURNAMES = ['Jordan', 'James', 'Bryant', 'Curry', 'Durant', "O'Neal", 'Wade', 'Mourning', 'Haslem', 'Butler', 'Adebayo', 'Herro', 'Bosh', 'Lillard', 'Antetokounmpo', 'Jokic', 'Doncic', 'Embiid', 'Iverson', 'Pippen', 'Rodman', 'Bird', 'Magic', 'Abdul-Jabbar', 'Olajuwon', 'Duncan', 'Garnett', 'Nowitzki', 'Westbrook', 'Harden', 'Irving', 'Tatum', 'Wembanyama', 'Morant', 'Edwards-Anthony'];
export const DENY_FULL = ['Michael Jordan', 'Chris Paul', 'Kevin Love', 'Dwayne Wade', 'Tony Parker', 'Mike Miller', 'Tyler Herro', 'Jimmy Butler', 'Kevin Garnett', 'Kyle Lowry', 'Jalen Brunson', 'Jaylen Brown', 'Mario Chalmers', 'Udonis Haslem', 'Ray Allen', 'Shawn Marion', 'Steve Smith', 'Glen Rice', 'Tim Hardaway', 'Alonzo Mourning', 'Chris Bosh', 'Cam Thomas', 'Paul George', 'Greg Oden', 'Max Christie', 'Caleb Martin', 'Darius Garland', 'Isaiah Thomas', 'Kobe Brown', 'Kendrick Perkins', 'Jalen Green', 'DJ Wilson', 'Reggie Miller', 'Bobby Jones', 'Mike Brown', 'Chris Clark', 'Josiah Johnson'];

export const HOODS = ['Hialeah', 'Little Havana', 'Overtown', 'Liberty City', 'Little Haiti', 'Kendall', 'Doral', 'Westchester', 'Wynwood', 'the Gables', 'Allapattah', 'North Miami', 'Opa-locka', 'Brickell', 'Homestead', 'Miami Gardens', 'Sweetwater', 'Carol City', 'Coconut Grove', 'Miami Beach', 'Cutler Bay', 'Aventura', 'North Beach', 'Edison'];
export const FROM_AWAY = ['Ohio', 'New Jersey', 'Toronto', 'Chicago', 'Minnesota', 'Brazil', 'Germany', 'the UK', 'Michigan', 'New York', 'Atlanta', 'Philly', 'Puerto Rico', 'the DR', 'Colombia', 'Venezuela', 'Spain', 'France', 'Texas', 'Montreal'];
// invented schools (high schools for the area, colleges for college players) - not real ones
export const SCHOOLS = [
  { name: 'Mangrove Bay', mascot: 'Herons' }, { name: 'Seagrape', mascot: 'Sharks' }, { name: 'Royal Poinciana Academy', mascot: 'Royals' }, { name: 'Ibis Point', mascot: 'Ibis' },
  { name: 'Banyan Creek', mascot: 'Bulldogs' }, { name: 'Pelican Isle', mascot: 'Pelicans' }, { name: 'Coquina Shores', mascot: 'Waves' }, { name: 'Bayside Tech', mascot: 'Engineers' },
  { name: 'Sabal Palm', mascot: 'Panthers' }, { name: 'Tarpon Grove', mascot: 'Tarpons' }, { name: 'Heron Key Academy', mascot: 'Knights' }, { name: 'Calle Ocho Prep', mascot: 'Gallos' },
  { name: 'North Biscayne', mascot: 'Barracudas' }, { name: 'Gumbo Limbo', mascot: 'Gators' },
];
export const COLLEGES = {
  d1: ['Bayfront University', 'Atlantic Southern', 'Gulf Coast A&M', 'Everglades State', 'Carolina Pines'],
  d2: ['Coral Coast State', 'Keystone Bay', 'Tidewater College', 'Sunbelt Christian'],
  d3: ['Palmetto College', 'Seminole Ridge', 'Northshore University', 'Brightwater'],
  naia: ['Key Grove University', 'St. Brendan', 'Lakeshore Baptist'],
  juco: ['Biscayne JC', 'Dade South CC', 'Indian River Valley CC', 'Panhandle CC'],
};
export const PRO = { overseas: ['Spain', 'Greece', 'Turkey', 'France', 'Germany', 'Israel', 'Australia', 'Japan', 'the Philippines', 'Puerto Rico', 'Mexico', 'Lithuania', 'Italy'], semipro: ['a semi-pro league', 'a summer pro-am', 'a minor league team'] };

export const SOLO = { shooter: ['Cash', 'Splash', 'Buckets', 'Wet'], slasher: ['Blur', 'Zoom', 'Turbo'], big: ['Tank', 'Tower', 'Big Body'], handler: ['Handles', 'Yo-Yo', 'Smooth'], defender: ['Glue', 'Lockdown'], raw: ['Bounce', 'Hops', 'Rocket'], crafty: ['Professor', 'Old School'], none: ['Bricks', 'Rookie'] };
export const MIAMI_NICK = ['Flaco', 'Chino', 'Papo', 'Junior', 'Gordo', 'Gato', 'Pelota', 'Mosquito', 'Tremendo', 'Yeyo', 'Pipo', 'Chuchi', 'Cuqui', 'Tito', 'Nene'];
