export type TransitScene = {
  id: string;
  line: string;
  station: string;
  lon: number;
  lat: number;
  heading: number;
  accent: string;
  underground: boolean;
};

// Station positions, approach bearings, and mapped levels from the bundled
// OpenStreetMap route geometry. The station architecture is illustrated.
export const transitScenes: TransitScene[] = [
  { id: "airport", line: "Airport Express", station: "IGI Airport · Terminal 3", lon: 77.086717, lat: 28.556457, heading: 1.505, accent: "#d65929", underground: true },
  { id: "yellow", line: "Yellow Line", station: "Rajiv Chowk", lon: 77.2194242, lat: 28.6327423, heading: 2.799, accent: "#c69518", underground: true },
  { id: "blue", line: "Blue Line", station: "Akshardham", lon: 77.2795258, lat: 28.6178791, heading: -2.550, accent: "#4169e1", underground: false },
  { id: "red", line: "Red Line", station: "Kashmere Gate", lon: 77.2282467, lat: 28.6674784, heading: 1.600, accent: "#cf4444", underground: false },
  { id: "green", line: "Green Line", station: "Punjabi Bagh West", lon: 77.1405633, lat: 28.6740136, heading: -1.708, accent: "#26784d", underground: false },
  { id: "violet", line: "Violet Line", station: "ITO", lon: 77.2410728, lat: 28.6281909, heading: -0.026, accent: "#7651ad", underground: true },
  { id: "pink", line: "Pink Line", station: "Mayur Vihar I", lon: 77.290655, lat: 28.603497, heading: 2.003, accent: "#d54f85", underground: false },
  { id: "magenta", line: "Magenta Line", station: "IGI Airport · Terminal 1", lon: 77.1226721, lat: 28.564868, heading: 0.179, accent: "#b7338a", underground: true },
  { id: "grey", line: "Grey Line", station: "Najafgarh", lon: 76.986563, lat: 28.6124258, heading: 1.530, accent: "#798197", underground: true },
  { id: "rapid-metro", line: "Gurugram Rapid Metro", station: "Cyber City", lon: 77.0891604, lat: 28.4980613, heading: -0.700, accent: "#447480", underground: false },
  { id: "rrts", line: "Namo Bharat RRTS", station: "New Ashok Nagar", lon: 77.3024534, lat: 28.5913032, heading: 2.499, accent: "#e75128", underground: false },
];

export const transitSceneZoom = 17;
