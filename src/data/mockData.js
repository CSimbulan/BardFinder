// Toronto venues — all real established music venues
// Coordinates verified via Google Places API
// Busker spots, pop-ups and house shows will be added by users through Add Your Venue

export const TORONTO_VENUES = [
  { id:'v1',  name:'The Horseshoe Tavern',     instagram:'@horseshoetavern',     address:'370 Queen St W',       latitude:43.6490702, longitude:-79.3958951, venue_type:'bar',          phone:'(416) 598-4226', website:'https://horseshoetavern.com',  is_supporter:true,  special_offers:'10% off drinks for GigFinder users!',       qr_points:25 },
  { id:'v2',  name:'Massey Hall',              address:'178 Victoria St',      latitude:43.6540326, longitude:-79.3789669, venue_type:'concert_hall', phone:'(416) 872-4255', website:'https://masseyhall.com',        is_supporter:true,  special_offers:'$5 off tickets for GigFinder users',        qr_points:50 },
  { id:'v3',  name:"Lee's Palace",             address:'529 Bloor St W',       latitude:43.6653194, longitude:-79.4095028, venue_type:'club',         phone:'(416) 532-1598', website:'https://leespalace.com',        is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v4',  name:'Velvet Underground',       address:'508 Queen St W',       latitude:43.6479006, longitude:-79.4015411, venue_type:'club',         phone:'(647) 351-9001', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v5',  name:"Sneaky Dee's",             instagram:'@sneakydees',             address:'431 College St',       latitude:43.6562274, longitude:-79.4074217, venue_type:'bar',          phone:'(416) 603-3090', website:'https://sneaky-dees.com',       is_supporter:true,  special_offers:'Free nachos with any drink purchase!',      qr_points:10 },
  { id:'v6',  name:'Rivoli',                   address:'334 Queen St W',       latitude:43.6492669, longitude:-79.3948949, venue_type:'bar',          phone:'(647) 494-4540', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v7',  name:'Danforth Music Hall',      address:'147 Danforth Ave',     latitude:43.6762444, longitude:-79.3570083, venue_type:'concert_hall', phone:'(416) 778-8163', website:'',                              is_supporter:true,  special_offers:'$5 off tickets for GigFinder users',        qr_points:50 },
  { id:'v8',  name:'Nathan Phillips Square',   address:'100 Queen St W',       latitude:43.6527069, longitude:-79.3834137, venue_type:'outdoor_space',phone:'',               website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v9',  name:'The Rex Hotel Jazz Bar',   address:'194 Queen St W',       latitude:43.6505964, longitude:-79.3885233, venue_type:'bar',          phone:'(416) 598-2475', website:'https://therex.ca',             is_supporter:true,  special_offers:'Free cover before 9PM for GigFinder!',      qr_points:15 },
  { id:'v10', name:'HISTORY',                  address:'1663 Queen St E',      latitude:43.6668199, longitude:-79.3135141, venue_type:'concert_hall', phone:'(416) 260-5566', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:50 },
  { id:'v11', name:'The Opera House',          address:'735 Queen St E',       latitude:43.6589105, longitude:-79.3487593, venue_type:'theater',      phone:'(416) 466-0313', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v12', name:'Burdock Music Hall',       address:'1184 Bloor St W',      latitude:43.6594974, longitude:-79.4377609, venue_type:'bar',          phone:'(416) 546-4033', website:'https://burdockto.com',         is_supporter:true,  special_offers:'2-for-1 craft beer before 8PM!',            qr_points:15 },
  { id:'v13', name:'The Great Hall',           address:'1087 Queen St W',      latitude:43.6434400, longitude:-79.4220832, venue_type:'concert_hall', phone:'(416) 792-1268', website:'https://thegreathall.ca',       is_supporter:true,  special_offers:'VIP lounge access for GigFinder Premium!',  qr_points:35 },
  { id:'v14', name:'El Mocambo',               instagram:'@elmocambo',               address:'464 Spadina Ave',      latitude:43.6575911, longitude:-79.4002005, venue_type:'club',         phone:'(780) 394-1041', website:'https://elmocambo.com',         is_supporter:true,  special_offers:'Free shot on arrival with GigFinder!',      qr_points:25 },
  { id:'v15', name:'Monarch Tavern',           address:'12 Clinton St',        latitude:43.6540701, longitude:-79.4135664, venue_type:'bar',          phone:'(416) 531-5833', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v16', name:'Handlebar',                address:'159 Augusta Ave',      latitude:43.6529160, longitude:-79.4011013, venue_type:'bar',          phone:'(647) 748-7433', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v17', name:'Meridian Hall',            address:'1 Front St E',         latitude:43.6466723, longitude:-79.3760205, venue_type:'concert_hall', phone:'(416) 368-6161', website:'https://meridianhall.com',      is_supporter:false, special_offers:'',                                          qr_points:50 },
  { id:'v18', name:'Jazz Bistro',              address:'251 Victoria St',      latitude:43.6557962, longitude:-79.3790595, venue_type:'restaurant',   phone:'(416) 363-5299', website:'https://jazzbistro.ca',         is_supporter:true,  special_offers:'Free dessert with dinner for GigFinder!',   qr_points:15 },
  { id:'v19', name:'The Rec Room',             address:'255 Bremner Blvd',     latitude:43.6412417, longitude:-79.3867806, venue_type:'bar',          phone:'(416) 815-0086', website:'https://therecroom.com',        is_supporter:false, special_offers:'',                                          qr_points:15 },
  { id:'v20', name:'The Cameron House',        address:'408 Queen St W',       latitude:43.6486417, longitude:-79.3975669, venue_type:'bar',          phone:'(416) 703-0811', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v21', name:'Adelaide Hall',            address:'250 Adelaide St W',    latitude:43.6485609, longitude:-79.3889531, venue_type:'club',         phone:'',               website:'',                              is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v22', name:'TD Music Hall',            address:'178 Victoria St',      latitude:43.6541008, longitude:-79.3788623, venue_type:'concert_hall', phone:'(416) 872-4255', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:50 },
  { id:'v23', name:'The Garrison',             address:'1197 Dundas St W',     latitude:43.6491333, longitude:-79.4223722, venue_type:'club',         phone:'(416) 519-9439', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v24', name:'The Concert Hall',         address:'888 Yonge St',         latitude:43.6731055, longitude:-79.3881371, venue_type:'concert_hall', phone:'(844) 936-2660', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:50 },
  { id:'v25', name:'The Reservoir Lounge',     address:'52 Wellington St E',   latitude:43.6485848, longitude:-79.3745828, venue_type:'restaurant',   phone:'(416) 955-0887', website:'',                              is_supporter:true,  special_offers:'Free cover Tue-Thu for GigFinder!',         qr_points:15 },
  { id:'v26', name:'Bovine Sex Club',          address:'542 Queen St W',       latitude:43.6476403, longitude:-79.4027839, venue_type:'bar',          phone:'(416) 504-4239', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v27', name:'The Painted Lady',         address:'218 Ossington Ave',    latitude:43.6491370, longitude:-79.4208611, venue_type:'bar',          phone:'',               website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v28', name:'Poetry Jazz Cafe',         address:'1078 Queen St W',      latitude:43.6437563, longitude:-79.4217503, venue_type:'cafe',         phone:'(416) 533-6695', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v29', name:'The Emmet Ray',            address:'924 College St',       latitude:43.6539151, longitude:-79.4256873, venue_type:'bar',          phone:'(416) 792-4497', website:'',                              is_supporter:true,  special_offers:'No cover Tuesdays for GigFinder!',          qr_points:10 },
  { id:'v30', name:'DROM Taberna',             address:'458 Queen St W',       latitude:43.6481885, longitude:-79.3995908, venue_type:'restaurant',   phone:'(647) 748-2099', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
  { id:'v31', name:'Junction Underground',     address:'2907 Dundas St W',     latitude:43.6651700, longitude:-79.4661916, venue_type:'club',         phone:'(416) 937-2025', website:'',                              is_supporter:false, special_offers:'',                                          qr_points:25 },
  { id:'v32', name:'Drake Underground',        address:'1150 Queen St W',      latitude:43.6432497, longitude:-79.4246963, venue_type:'club',         phone:'(416) 531-5042', website:'',                              is_supporter:true,  special_offers:'$5 off tickets for GigFinder users',        qr_points:25 },
  { id:'v33', name:'Charlemagne Cocktail Bar', address:'100 Portland St',      latitude:43.6452811, longitude:-79.4005498, venue_type:'bar',          phone:'',               website:'',                              is_supporter:false, special_offers:'',                                          qr_points:10 },
]

// Dynamic dates so events always show as live
const today     = new Date().toISOString().split('T')[0]
const tomorrow  = new Date(Date.now() + 86400000).toISOString().split('T')[0]
const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

export const TORONTO_EVENTS = [
  // TODAY — all at real established venues
  { id:'e1',  venue_id:'v1',  artist_name:'The Beaches',         spotify:'https://open.spotify.com/artist/7I7GKz5sJlHi2xhT7FP7gy', instagram:'@thebeachesband', website:'https://thebeachesband.com',         event_title:'Summer Nights Tour',      date:today,     start_time:'9:00 PM',  genre:'indie',      ticket_price:20, is_featured:true  },
  { id:'e2',  venue_id:'v2',  artist_name:'Bahamas',             spotify:'https://open.spotify.com/artist/4bIwYJtFJAEQjR7RotJAlY', bandcamp:'https://bahamasmusic.bandcamp.com',             event_title:'Sad Hunk Tour',           date:today,     start_time:'8:00 PM',  genre:'folk',       ticket_price:45, is_featured:true  },
  { id:'e3',  venue_id:'v3',  artist_name:'Dilly Dally',         event_title:'Grunge Night',            date:today,     start_time:'10:00 PM', genre:'rock',       ticket_price:15, is_featured:false },
  { id:'e4',  venue_id:'v5',  artist_name:'Jazz Cartier',        event_title:'Fleurever',               date:today,     start_time:'9:30 PM',  genre:'hip_hop',    ticket_price:18, is_featured:false },
  { id:'e5',  venue_id:'v9',  artist_name:'Mike Downes Trio',    event_title:'Late Night Jazz',         date:today,     start_time:'9:00 PM',  genre:'jazz',       ticket_price:0,  is_featured:false },
  { id:'e6',  venue_id:'v14', artist_name:'PUP',                 spotify:'https://open.spotify.com/artist/2cAJOgHnGMzlYGTN4pLNVd', instagram:'@puptheband', website:'https://puptheband.com',                 event_title:'The Dream Is Over',       date:today,     start_time:'9:00 PM',  genre:'punk',       ticket_price:22, is_featured:true  },
  { id:'e7',  venue_id:'v6',  artist_name:'BadBadNotGood',       spotify:'https://open.spotify.com/artist/7FIoNSxz3N5y4gd8d1PmLR', soundcloud:'https://soundcloud.com/badbadnotgood',       event_title:'Late Night Jazz',         date:today,     start_time:'11:00 PM', genre:'jazz',       ticket_price:12, is_featured:false },
  { id:'e8',  venue_id:'v12', artist_name:'Zoon',                event_title:'Polaris Prize Night',     date:today,     start_time:'8:00 PM',  genre:'indie',      ticket_price:15, is_featured:false },
  { id:'e9',  venue_id:'v13', artist_name:'Witch Prophet',       event_title:'DNA Activation',         date:today,     start_time:'9:30 PM',  genre:'r&b',        ticket_price:20, is_featured:false },
  { id:'e10', venue_id:'v15', artist_name:'The Dirty Nil',       event_title:'Buyback Tour',            date:today,     start_time:'10:00 PM', genre:'rock',       ticket_price:12, is_featured:false },
  { id:'e11', venue_id:'v18', artist_name:'Molly Johnson',       event_title:'Friday Night Jazz',      date:today,     start_time:'7:30 PM',  genre:'jazz',       ticket_price:25, is_featured:false },
  { id:'e12', venue_id:'v4',  artist_name:'Weaves',              event_title:'Wide Open',               date:today,     start_time:'9:00 PM',  genre:'indie',      ticket_price:15, is_featured:false },
  { id:'e13', venue_id:'v20', artist_name:'Fraser Melvin Blues', event_title:'Thursday Blues Night',    date:today,     start_time:'9:00 PM',  genre:'blues',      ticket_price:0,  is_featured:false },
  { id:'e14', venue_id:'v25', artist_name:'Shane Phillips Trio', event_title:'Friday Night Grooves',   date:today,     start_time:'8:00 PM',  genre:'jazz',       ticket_price:10, is_featured:false },
  { id:'e15', venue_id:'v29', artist_name:'Emmet Jazz Band',     event_title:'Whisky & Jazz Night',    date:today,     start_time:'8:30 PM',  genre:'jazz',       ticket_price:15, is_featured:false },
  { id:'e16', venue_id:'v26', artist_name:'Dead Tired',          event_title:'Punk Night on Queen',    date:today,     start_time:'10:00 PM', genre:'punk',       ticket_price:8,  is_featured:false },
  { id:'e17', venue_id:'v30', artist_name:'Flamenco Toronto',    event_title:'Flamenco Friday',        date:today,     start_time:'8:00 PM',  genre:'folk',       ticket_price:20, is_featured:false },
  { id:'e18', venue_id:'v32', artist_name:'U.S. Girls',          event_title:'Drake Underground Show', date:today,     start_time:'9:00 PM',  genre:'electronic', ticket_price:20, is_featured:false },
  { id:'e19', venue_id:'v23', artist_name:'Rend Collective',     event_title:'Dundas Indie Night',     date:today,     start_time:'9:30 PM',  genre:'indie',      ticket_price:15, is_featured:false },
  // TOMORROW
  { id:'e20', venue_id:'v7',  artist_name:'Alvvays',             event_title:'Blue Rev Tour',           date:tomorrow,  start_time:'8:30 PM',  genre:'indie',      ticket_price:35, is_featured:true  },
  { id:'e21', venue_id:'v10', artist_name:'Tory Lanez',          event_title:'Daystar Tour',            date:tomorrow,  start_time:'9:00 PM',  genre:'hip_hop',    ticket_price:55, is_featured:true  },
  { id:'e22', venue_id:'v17', artist_name:'Diana Krall',         event_title:'This Dream of You',      date:tomorrow,  start_time:'8:00 PM',  genre:'jazz',       ticket_price:85, is_featured:true  },
  { id:'e23', venue_id:'v11', artist_name:'Protest the Hero',    event_title:'Volition Tour',          date:tomorrow,  start_time:'7:30 PM',  genre:'metal',      ticket_price:28, is_featured:false },
  { id:'e24', venue_id:'v16', artist_name:'Orville Peck',        event_title:'Bronco Tour',             date:tomorrow,  start_time:'9:00 PM',  genre:'country',    ticket_price:20, is_featured:false },
  { id:'e25', venue_id:'v24', artist_name:'The National',        event_title:'First Two Pages Tour',   date:tomorrow,  start_time:'8:00 PM',  genre:'indie',      ticket_price:65, is_featured:true  },
  { id:'e26', venue_id:'v31', artist_name:'Junction Jam Session',event_title:'Thursday Night Sessions',date:tomorrow,  start_time:'8:00 PM',  genre:'rock',       ticket_price:15, is_featured:false },
  // YESTERDAY
  { id:'e27', venue_id:'v1',  artist_name:'Daniel Caesar',       event_title:'CASE STUDY 01',          date:yesterday, start_time:'8:30 PM',  genre:'r&b',        ticket_price:65, is_featured:false },
  { id:'e28', venue_id:'v2',  artist_name:'Tame Impala',         event_title:'The Slow Rush Tour',     date:yesterday, start_time:'8:00 PM',  genre:'indie',      ticket_price:75, is_featured:false },
]

export const GENRES = [
  'rock','pop','jazz','blues','country','electronic',
  'hip_hop','reggae','folk','classical','indie','punk',
  'metal','r&b','alternative'
]

export const AVATAR_ITEMS = [
  { id:'hat_beanie',    name:'Beanie',        slot:'hat',       color:'#ef4444', price:50,   currency:'points', emoji:'🧢', description:'Cozy red beanie' },
  { id:'hat_tophat',   name:'Top Hat',        slot:'hat',       color:'#1e293b', price:120,  currency:'points', emoji:'🎩', description:'Very distinguished' },
  { id:'hat_crown',    name:'Crown',          slot:'hat',       color:'#fbbf24', price:2.99, currency:'money',  emoji:'👑', description:'For music royalty' },
  { id:'hat_cap',      name:'Baseball Cap',   slot:'hat',       color:'#3b82f6', price:30,   currency:'points', emoji:'🧢', description:'Classic blue cap' },
  { id:'shirt_band',   name:'Band Tee',       slot:'shirt',     color:'#111827', price:60,   currency:'points', emoji:'👕', description:'Vintage black band tee' },
  { id:'shirt_denim',  name:'Denim Jacket',   slot:'shirt',     color:'#3b82f6', price:100,  currency:'points', emoji:'🧥', description:'Classic denim jacket' },
  { id:'shirt_leather',name:'Leather Jacket', slot:'shirt',     color:'#292524', price:4.99, currency:'money',  emoji:'🥼', description:'Rocker leather jacket' },
  { id:'shirt_flannel',name:'Flannel Shirt',  slot:'shirt',     color:'#dc2626', price:80,   currency:'points', emoji:'👕', description:'Red flannel' },
  { id:'pants_jeans',  name:'Skinny Jeans',   slot:'pants',     color:'#1d4ed8', price:70,   currency:'points', emoji:'👖', description:'Blue skinny jeans' },
  { id:'pants_cargo',  name:'Cargo Pants',    slot:'pants',     color:'#4d7c0f', price:90,   currency:'points', emoji:'👖', description:'Olive cargo pants' },
  { id:'pants_leather',name:'Leather Pants',  slot:'pants',     color:'#1c1917', price:3.99, currency:'money',  emoji:'👖', description:'Rockstar leather pants' },
  { id:'shoes_boots',  name:'Combat Boots',   slot:'shoes',     color:'#292524', price:80,   currency:'points', emoji:'👢', description:'Heavy combat boots' },
  { id:'shoes_sneak',  name:'Sneakers',       slot:'shoes',     color:'#f1f5f9', price:50,   currency:'points', emoji:'👟', description:'Clean white sneakers' },
  { id:'shoes_plat',   name:'Platform Boots', slot:'shoes',     color:'#7c3aed', price:5.99, currency:'money',  emoji:'👢', description:'Purple platform boots' },
  { id:'acc_guitar',   name:'Mini Guitar',    slot:'accessory', color:'#92400e', price:150,  currency:'points', emoji:'🎸', description:'Carry your axe' },
  { id:'acc_badge',    name:'VIP Badge',      slot:'accessory', color:'#fbbf24', price:9.99, currency:'money',  emoji:'🏅', description:'Gold VIP badge' },
  { id:'acc_phones',   name:'Headphones',     slot:'accessory', color:'#0f172a', price:100,  currency:'points', emoji:'🎧', description:'Over-ear headphones' },
]
