import { openDb } from './db.js';
import { validateEvent } from './events.js';

// Demo media: free Pexels photos and Mixkit videos (credits in the README).
const px = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
// 360p: posters are card-sized, and 720p made the pages download ~5x more video.
const mx = (id) => `https://assets.mixkit.co/videos/${id}/${id}-360.mp4`;

// [code, name, venue, category, days from today, start hour (IST), price ₹, seats, poster, gallery]
const EVENTS = [
  ['FOOTY-DERBY', 'Kolkata Football Derby', 'Salt Lake Stadium, Kolkata', 'sports', 3, 17, 650, 500, mx(43481), [px(16014450), px(31160149), mx(4576)]],
  ['JAZZ-BLR', 'Bangalore Jazz Evening', 'Blue Frog, Bengaluru', 'concert', 5, 20, 1200, 60, px(9418651), [mx(652), px(7450654), mx(43754), px(756507)]],
  ['HAMLET-DEL', 'Hamlet', 'Kamani Auditorium, New Delhi', 'theatre', 8, 18, 900, 80, px(713149), [px(4722571), px(4507866)]],
  ['COLDPLAY-MUM', 'Skyline Pop Festival', 'DY Patil Stadium, Mumbai', 'concert', 12, 19, 4500, 250, mx(14084), [px(30433578), mx(14115), px(20532119)]],
  ['IPL-FINAL', 'Cricket League Final', 'Eden Gardens, Kolkata', 'sports', 20, 19, 2500, 0, px(9153466), [px(31852382), px(29949985), px(35887595)]],
  ['REACTCONF-25', 'Frontend India Conference', 'Taj Convention Centre, Goa', 'conference', 30, 9, 8000, 120, px(3321793), [mx(13192), px(29708277), mx(23312)]],
  ['INDIE-PUNE', 'Indie Night', 'Hard Rock Cafe, Pune', 'concert', 35, 20, 799, 150, px(1105666), [mx(24162), px(154147), mx(14085), px(1047442)]],

  ['EDM-GOA', 'Goa Sunset Beats', 'Vagator Beach, Goa', 'concert', 4, 16, 2999, 800, mx(4187), [px(30169356), px(426976), mx(14115)]],
  ['ROCK-SHL', 'Shillong Rock Weekend', 'Polo Grounds, Shillong', 'concert', 9, 17, 1499, 400, mx(24162), [px(154147), px(1047442)]],
  ['JAZZ-MUM', 'Jazz by the Bay', 'Royal Opera House, Mumbai', 'concert', 14, 20, 1800, 6, px(756507), [mx(43754), px(7450654)]],
  ['BOLLY-HYD', 'Bollywood Live', 'Gachibowli Stadium, Hyderabad', 'concert', 18, 19, 1999, 1200, mx(14085), [px(30433578), px(20532119)]],
  ['INDIE-BLR', 'Bengaluru Indie Fest', 'Palace Grounds, Bengaluru', 'concert', 24, 15, 1299, 600, px(154147), [mx(24162), px(1047442)]],
  ['EDM-DEL', 'Delhi Bass Festival', 'Jawaharlal Nehru Stadium, New Delhi', 'concert', 33, 18, 3499, 1500, px(30169356), [mx(4187), px(426976)]],
  ['FOLK-JAI', 'Rajasthan Folk Nights', 'Albert Hall Lawns, Jaipur', 'concert', 40, 19, 699, 300, px(20532119), [mx(14115), px(1047442)]],
  ['JAZZ-KOL', 'Kolkata Jazz Weekend', 'Dalhousie Institute, Kolkata', 'concert', 47, 19, 999, 120, mx(652), [px(9418651), px(756507)]],
  ['FEST-GHY', 'Northeast Music Carnival', 'Sarusajai Stadium, Guwahati', 'concert', 55, 16, 1199, 900, mx(14084), [px(30433578), px(154147)]],

  ['DANCE-CHN', 'Bharatanatyam Margazhi Recital', 'The Music Academy, Chennai', 'theatre', 6, 18, 500, 200, px(36121661), [px(34717651), px(40394018)]],
  ['KATHAKALI-KOC', 'Kathakali Night', 'JT Performing Arts Centre, Kochi', 'theatre', 11, 19, 600, 150, px(29451109), [px(31843395), px(16039776)]],
  ['COMEDY-BLR', 'Stand-up Saturday', 'Chowdiah Memorial Hall, Bengaluru', 'theatre', 7, 21, 799, 4, px(10078868), [px(10063045)]],
  ['COMEDY-IDR', 'Indore Laugh Riot', 'Brilliant Convention Centre, Indore', 'theatre', 16, 20, 999, 350, px(10063045), [px(10078868)]],
  ['MACBETH-KOL', 'Macbeth', 'Academy of Fine Arts, Kolkata', 'theatre', 21, 18, 450, 180, px(4722571), [px(713149), px(4507866)]],
  ['ODISSI-BBS', 'Odissi Dance Festival', 'Rabindra Mandap, Bhubaneswar', 'theatre', 28, 18, 300, 250, px(40394018), [px(16039776), px(36121661)]],
  ['GHALIB-LKO', 'Ghalib: A Play', 'Sant Gadge Auditorium, Lucknow', 'theatre', 38, 19, 400, 220, px(4507866), [px(713149), px(4722571)]],

  ['MARATHON-MUM', 'Mumbai City Marathon', 'Marine Drive, Mumbai', 'sports', 25, 6, 1500, 5000, mx(15687), [px(2402738), px(2654902), mx(49464)]],
  ['HALF-NGP', 'Nagpur Half Marathon', 'Futala Lake, Nagpur', 'sports', 42, 6, 1200, 3000, px(32944989), [px(2461982), mx(49464)]],
  ['NIGHTRUN-DEL', 'Delhi Night Run', 'India Gate, New Delhi', 'sports', 60, 21, 900, 2000, px(2461982), [px(2654902), mx(15687)]],
  ['HOCKEY-BBS', 'Hockey International', 'Kalinga Stadium, Bhubaneswar', 'sports', 10, 19, 400, 1500, px(18516620), [px(34152393), px(3746008), px(3737554)]],
  ['BADMINTON-LKO', 'Lucknow Badminton Open', 'BBD Badminton Academy, Lucknow', 'sports', 15, 14, 350, 800, px(8796050), [px(8007089), px(29873465), px(35647211)]],
  ['TENNIS-PUNE', 'Pune Tennis Open', 'Balewadi Stadium, Pune', 'sports', 22, 16, 750, 1000, px(171568), [mx(878), px(18016926), mx(880)]],
  ['KABADDI-PAT', 'Kabaddi League Clash', 'Patliputra Sports Complex, Patna', 'sports', 13, 19, 300, 2500, px(10347115), []],
  ['T20-AHM', 'T20 Showdown', 'Narendra Modi Stadium, Ahmedabad', 'sports', 27, 19, 1100, 10000, px(31852382), [px(29949985), px(9153466)]],
  ['TEST-CHN', 'Test Match: Day 1', 'MA Chidambaram Stadium, Chennai', 'sports', 45, 9, 600, 4000, px(35887595), [px(31852382)]],
  ['FOOTY-KOC', 'Kerala Football Derby', 'Jawaharlal Nehru Stadium, Kochi', 'sports', 19, 19, 300, 3000, mx(4576), [px(16014450), px(31160149)]],
  ['FOOTY-GOA', 'Goa Football Clash', 'Fatorda Stadium, Margao', 'sports', 31, 19, 400, 1800, px(31160149), [mx(43481), px(16014450)]],

  ['AI-BLR', 'AI Builders Summit', 'BIEC, Bengaluru', 'conference', 17, 9, 4999, 600, px(35335992), [mx(13192), px(39570524)]],
  ['FOUNDERS-DEL', 'Founders Summit', 'Bharat Mandapam, New Delhi', 'conference', 36, 10, 3999, 800, px(22669860), [mx(23312), px(29708277)]],
  ['FINTECH-MUM', 'Fintech Forum', 'Jio World Centre, Mumbai', 'conference', 50, 9, 6999, 500, px(39570524), [px(3321793), mx(13192)]],
  ['DEVDAY-TVM', 'Developer Day', 'Technopark, Thiruvananthapuram', 'conference', 64, 9, 1999, 700, px(29708277), [px(35335992), mx(23312)]],
  ['CLIMATE-CHD', 'Climate Action Conference', 'Tagore Theatre, Chandigarh', 'conference', 75, 10, 999, 300, px(3321793), [px(22669860)]],
];

const startsAt = (days, hourIst) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourIst - 6, 30, 0, 0); // IST is UTC+5:30
  return date.toISOString();
};

/** Inserts the demo events whose code is not taken yet; returns how many were added. */
export function seed(db) {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO events (code, name, venue, category, startsAt, price, seats, posterUrl, gallery)
    VALUES (:code, :name, :venue, :category, :startsAt, :price, :seats, :posterUrl, :gallery)
  `);
  let added = 0;
  for (const [code, name, venue, category, days, hour, price, seats, posterUrl, gallery] of EVENTS) {
    const event = validateEvent({ code, name, venue, category, startsAt: startsAt(days, hour), price, seats, posterUrl, gallery });
    added += Number(insert.run({ ...event, gallery: JSON.stringify(event.gallery) }).changes);
  }
  return added;
}

if (import.meta.main) {
  const { DB_PATH = 'events.db' } = process.env;
  console.log(`Added ${seed(openDb(DB_PATH))} demo events to ${DB_PATH}.`);
}
