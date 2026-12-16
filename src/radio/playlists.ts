import { resolveRoute } from "../engine/routes.ts"
import { TRACKS, type RadioTrack } from "./tracks.ts"

export const MARATHI_TRACKS: RadioTrack[] = [
  { title: "Sutalaay Ga Thartharaat", artists: "Sudesh Bhosle, Vinay Mandke, Anupama Deshpande", film: "Thartharat, 1990", primaryId: "nOAZPu20PFY", alternateId: "cs-R9uZkTy4" },
  { title: "Chiki Chiki Booboom Boom", artists: "Usha Mangeshkar, Amit Kumar", film: "Thartharat, 1990", primaryId: "fqCHd55Das0", alternateId: "awYoDRzvP9w" },
  { title: "Shingala Navra", artists: "Shrikant Narayan, Shaila Chikhale", film: "Gori Gori Vesavchi Pori, 1990", primaryId: "3O8DRmai0iQ", alternateId: "mP2kaSmjqkw" },
  { title: "Chheduya Chheduya Prem Gane", artists: "Sudesh Bhosle, Vinay Mandke, Jyotsna Hardikar", film: "Feka Feki, 1991", primaryId: "5vgy-ROOhzY", alternateId: "lQQ3BXVxWXU" },
  { title: "Porichya Pathi Pathi", artists: "Sudesh Bhosle", film: "Feka Feki, 1991", primaryId: "QyGIKljO4_0", alternateId: "oGPjDZI3rI8" },
  { title: "Tiraki Topiwale", artists: "Sudesh Bhosle, Bela Sulakhe", film: "Aflatoon, 1990", primaryId: "BP_fwmOF0-k", alternateId: "wfimegAlhJQ" },
  { title: "Himmat Bagh Ya Mardachi", artists: "Vinay Mandke, Jyotsna Hardikar", film: "Aflatoon, 1990", primaryId: "cBQt6ENGGc0", alternateId: "PT3ZPwFZ5cs" },
  { title: "Gujarat Na Dandia Mumbai Chi Tipari", artists: "Suresh Wadkar, Kavita Krishnamurthy", film: "Dhamal Babalya Ganapyachi, 1990", primaryId: "W4VFWKt6PW0", alternateId: "5JNsMhBwWGM" },
  { title: "Pritichya Jalyaat Gavala Masa", artists: "Asha Bhosle, Suresh Wadkar", film: "Jivalaga, 1992", primaryId: "EM5fH1Rvxqw", alternateId: "zRRmJ4J92k4" },
  { title: "Rupwati, Gudwati, Pyaari Kiti", artists: "Suresh Wadkar, Shoba Joshi, Nishigandha Wad", film: "Eka Peksha Ek, 1990", primaryId: "Rj0FD8K9Psk", alternateId: "13mi4O28YNo" },
]

export const KANNADA_TRACKS: RadioTrack[] = [
  { title: "Baa Kuniva Thai Thai", artists: "SPB, Manjula", film: "Aasegobba Meesegobba, 1990", primaryId: "ofKLT2OByyg", alternateId: "oFLJLRrdN7M" },
  { title: "Thanana Thandana", artists: "Shivarajkumar, Manjula", film: "Aasegobba Meesegobba, 1990", primaryId: "eN7zXugzllA", alternateId: "aipRMo0XDug" },
  { title: "Bombatu Bombatu", artists: "Shivarajkumar, Raghavendra Rajkumar", film: "Aasegobba Meesegobba, 1990", primaryId: "EZbZd4a09rs", alternateId: "Y6ygncuqJjk" },
  { title: "Madikeri Sipayi", artists: "SPB, K.S. Chithra", film: "Mutthina Haara, 1990", primaryId: "oQGg2OiyhbY", alternateId: "_HFkfEjbchY" },
  { title: "Saaru Saaru Miltry Saaru", artists: "SPB, Latha Hamsalekha", film: "Mutthina Haara, 1990", primaryId: "ZMOfJ3gcKiU", alternateId: "vdDRLqTn4I4" },
  { title: "Burude Burude", artists: "Mano, K.S. Chithra", film: "Ramachari, 1991", primaryId: "_MUx--alMm0", alternateId: "2QjVZG4J64w" },
  { title: "Madhya Rathrili Highway", artists: "SPB, S. Janaki", film: "Shanthi Kranthi, 1991", primaryId: "I3V_-3oSivw", alternateId: "w8vI2xMjtdk" },
  { title: "Mehabooba Mehabooba", artists: "Mano", film: "Om, 1995", primaryId: "IKIzBGM4_VE", alternateId: "dd0S8FHYlgo" },
  { title: "Ko Ko Koliye", artists: "SPB", film: "Sipayi, 1996", primaryId: "XFsbrk0wcqM", alternateId: "x63TIqSlRd4" },
  { title: "Hey Rukkamma", artists: "SPB", film: "Sipayi, 1996", primaryId: "uUHvnZfKmsY", alternateId: "rVIBeXmjmdY" },
]

export function tracksForRoute(id: string | null) {
  switch (resolveRoute(id).id) {
    case "delhi-jaipur": return TRACKS
    case "bengaluru-mysuru": return KANNADA_TRACKS
    default: return MARATHI_TRACKS
  }
}
