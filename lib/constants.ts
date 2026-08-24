export const APP_NAME = "Sistema de Control de Conduces";

/** Zona horaria de la operación (República Dominicana, sin horario de verano). */
export const BUSINESS_TIMEZONE = "America/Santo_Domingo";

export const SERVICE_TYPES = [
  "Raciones de Almuerzo Escolar con Postre",
  "Desayuno",
  "Merienda",
  "Otro",
] as const;

export type ServiceType = (typeof SERVICE_TYPES)[number];

export const DEFAULT_SERVICE_TYPE: ServiceType = SERVICE_TYPES[0];

export const ROLES = ["admin", "digitador", "consulta"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador",
  digitador: "Digitador",
  consulta: "Consulta",
};

export const DELIVERY_STATUS = ["active", "cancelled"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUS)[number];

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  active: "Activo",
  cancelled: "Anulado",
};

export const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

/** Nombres de mes en español, compartidos por Resumen Mensual, Cierre Mensual e Historial. */
export const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

export const DOMINICAN_PROVINCES = [
  "Azua",
  "Bahoruco",
  "Barahona",
  "Dajabón",
  "Distrito Nacional",
  "Duarte",
  "El Seibo",
  "Elías Piña",
  "Espaillat",
  "Hato Mayor",
  "Hermanas Mirabal",
  "Independencia",
  "La Altagracia",
  "La Romana",
  "La Vega",
  "María Trinidad Sánchez",
  "Monseñor Nouel",
  "Monte Cristi",
  "Monte Plata",
  "Pedernales",
  "Peravia",
  "Puerto Plata",
  "Samaná",
  "San Cristóbal",
  "San José de Ocoa",
  "San Juan",
  "San Pedro de Macorís",
  "Sánchez Ramírez",
  "Santiago",
  "Santiago Rodríguez",
  "Santo Domingo",
  "Valverde",
] as const;
