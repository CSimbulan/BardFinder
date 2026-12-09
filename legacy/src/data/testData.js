// TEST DATA — remove before launch
// This file simulates a full user scenario for testing

export const TEST_FRIEND = {
  uid: 'test_friend_001',
  username: 'TorontoRockFan',
  level: 5,
  points: 340,
  coins: 12,
  total_events_attended: 23,
  avatar_style: 'rocker',
  favorite_genres: ['rock', 'punk', 'indie'],
}

// A test event you can scan QR for
export const TEST_EVENT = {
  id: 'test_event_001',
  event_name: 'Queen West Punk Night — TEST',
  venue_name: 'The Horseshoe Tavern',
  venue_id: 'v1',
  date: new Date().toISOString().split('T')[0], // always today
  doors_time: '8:00 PM',
  end_time: '2:00 AM',
  ticket_price: 0,
  description: 'A test event for scanning QR codes. Free entry for the creator!',
  promoter_uid: 'YOU',
  invite_code: 'TEST99',
  status: 'active',
  genre: 'punk',
}

// QR value for the test event
export const TEST_QR_VALUE = 'gigfinder:event:test_event_001'

// Today's shows pre-loaded as RSVPs for testing
export const TEST_RSVPS = ['e6', 'e7'] // PUP at El Mocambo, BadBadNotGood at Rivoli
