export interface CityPreset {
  id: string;
  name: string;
  lat: number;
  lng: number;
  plaza: string;
}

export const CITIES: CityPreset[] = [
  { id: "soho", name: "London · Soho", lat: 51.5136, lng: -0.1365, plaza: "Soho Square" },
  { id: "midtown", name: "New York · Midtown", lat: 40.758, lng: -73.9855, plaza: "Times Square" },
  { id: "shibuya", name: "Tokyo · Shibuya", lat: 35.6595, lng: 139.7005, plaza: "Shibuya Crossing" },
  { id: "marais", name: "Paris · Le Marais", lat: 48.8575, lng: 2.358, plaza: "Place des Vosges" },
];

export const DEFAULT_CITY = CITIES[0];
