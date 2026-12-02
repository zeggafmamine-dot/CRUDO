export const CITY_BUILDINGS={
  "logistics_land": {
    "name": "Centro logístico terrestre",
    "width": 60,
    "depth": 44,
    "description": "Almacenes y muelles de carga",
    "category": "Industria y logística"
  },
  "logistics_water": {
    "name": "Centro logístico acuático",
    "width": 72,
    "depth": 48,
    "description": "Muelle portuario, grúas y agua decorativa",
    "category": "Industria y logística"
  },
  "headquarters": {
    "name": "Sede de empresa",
    "width": 32,
    "depth": 28,
    "description": "Oficinas y entrada principal",
    "category": "Industria y logística"
  },
  "refinery": {
    "name": "Refinería",
    "width": 80,
    "depth": 60,
    "description": "Columnas, hornos, tanques y conducciones",
    "category": "Industria y logística"
  },
  "gas_station": {
    "name": "Gasolinera",
    "width": 32,
    "depth": 24,
    "description": "Marquesina, surtidores y tienda",
    "category": "Industria y logística"
  },
  "bank": {
    "name": "Banco",
    "width": 24,
    "depth": 20,
    "description": "Sucursal con pórtico",
    "category": "Servicios e instituciones"
  },
  "central_bank": {
    "name": "Banco central",
    "width": 48,
    "depth": 36,
    "description": "Edificio monumental",
    "category": "Servicios e instituciones"
  },
  "town_hall": {
    "name": "Ayuntamiento",
    "width": 40,
    "depth": 32,
    "description": "Palacio municipal con reloj",
    "category": "Servicios e instituciones"
  },
  "school": {
    "name": "Escuela",
    "width": 48,
    "depth": 36,
    "description": "Aulas y patio",
    "category": "Servicios e instituciones"
  },
  "cottage": {
    "name": "Casa de campo",
    "width": 12,
    "depth": 12,
    "description": "Una planta, tejado a dos aguas",
    "category": "Viviendas bajas"
  },
  "bungalow": {
    "name": "Bungaló",
    "width": 16,
    "depth": 12,
    "description": "Una planta, cubierta plana y porche",
    "category": "Viviendas bajas"
  },
  "brick_house": {
    "name": "Casa de ladrillo",
    "width": 12,
    "depth": 16,
    "description": "Dos plantas y chimenea",
    "category": "Viviendas bajas"
  },
  "villa": {
    "name": "Villa señorial",
    "width": 24,
    "depth": 20,
    "description": "Dos plantas, alas y jardín",
    "category": "Viviendas bajas"
  },
  "duplex": {
    "name": "Casa pareada",
    "width": 20,
    "depth": 16,
    "description": "Dos viviendas adosadas",
    "category": "Viviendas bajas"
  },
  "rowhouses": {
    "name": "Hilera de casas",
    "width": 32,
    "depth": 16,
    "description": "Cuatro casas de colores diferentes",
    "category": "Viviendas bajas"
  },
  "flats3": {
    "name": "Bloque clásico · 3 plantas",
    "width": 24,
    "depth": 20,
    "description": "Fachada de piedra y cornisas",
    "category": "Bloques residenciales"
  },
  "flats4": {
    "name": "Bloque de ladrillo · 4 plantas",
    "width": 24,
    "depth": 24,
    "description": "Fachada urbana de ladrillo",
    "category": "Bloques residenciales"
  },
  "flats5": {
    "name": "Bloque moderno · 5 plantas",
    "width": 28,
    "depth": 20,
    "description": "Balcones y fachada clara",
    "category": "Bloques residenciales"
  },
  "flats6": {
    "name": "Bloque en L · 6 plantas",
    "width": 32,
    "depth": 28,
    "description": "Dos alas y patio",
    "category": "Bloques residenciales"
  },
  "tower8": {
    "name": "Torre residencial · 8 plantas",
    "width": 24,
    "depth": 24,
    "description": "Torre estrecha con balcones",
    "category": "Bloques residenciales"
  },
  "tower12": {
    "name": "Torre residencial · 12 plantas",
    "width": 28,
    "depth": 28,
    "description": "Torre con retranqueos",
    "category": "Bloques residenciales"
  }
} as const;
export type CityKind=keyof typeof CITY_BUILDINGS;
export const CITY_KINDS=Object.keys(CITY_BUILDINGS) as CityKind[];
export function isCityKind(value:string):value is CityKind{return Object.hasOwn(CITY_BUILDINGS,value);}
