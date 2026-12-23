/** Ready categories for a town, put together from what "best of" votes of local papers commonly ask. No names inside. */
export const READY: { group: string; categories: string[] }[] = [
  { group: "Food", categories: ["Bakery", "Barbecue", "Breakfast", "Brunch", "Burger", "Burrito", "Catering", "Chicken Wings", "Chinese Restaurant", "Deli", "Dessert", "Donuts", "Family Restaurant", "Fine Dining", "Food Truck", "French Fries", "Ice Cream", "Indian Restaurant", "Italian Restaurant", "Japanese Restaurant", "Mexican Restaurant", "New Restaurant", "Outdoor Dining", "Pizza", "Sandwich", "Seafood", "Steak", "Sushi", "Tacos", "Thai Restaurant", "Vegetarian Menu"] },
  { group: "Drinks and Going Out", categories: ["Bar", "Bartender", "Brewery", "Cocktails", "Coffee Shop", "Happy Hour", "Karaoke", "Live Music Venue", "Margarita", "Sports Bar", "Trivia Night", "Wine List"] },
  { group: "Shopping", categories: ["Antique Shop", "Bookstore", "Boutique", "Bridal Shop", "Children's Store", "Farmers Market", "Florist", "Furniture Store", "Garden Center", "Gift Shop", "Grocery Store", "Hardware Store", "Jewelry Store", "Liquor Store", "Men's Clothing", "Pharmacy", "Shoe Store", "Sporting Goods", "Thrift Store", "Toy Store", "Women's Clothing"] },
  { group: "Beauty and Wellness", categories: ["Barbershop", "Day Spa", "Facial", "Gym", "Hair Salon", "Hair Stylist", "Massage", "Med Spa", "Nail Salon", "Personal Trainer", "Pilates Studio", "Tattoo Studio", "Yoga Studio"] },
  { group: "Health", categories: ["Chiropractor", "Dentist", "Dermatologist", "Eye Doctor", "Family Doctor", "Hearing Center", "Home Care", "Mental Health Practice", "Orthodontist", "Pediatrician", "Physical Therapy", "Senior Living", "Urgent Care"] },
  { group: "Home and Garden", categories: ["Cleaning Service", "Electrician", "Flooring", "Handyman", "Heating and Cooling", "Home Builder", "Interior Designer", "Kitchen and Bath", "Landscaper", "Lawn Care", "Moving Company", "Painter", "Pest Control", "Plumber", "Pool Service", "Remodeling", "Roofer", "Window Company"] },
  { group: "Services", categories: ["Accountant", "Bank or Credit Union", "Car Wash", "Dry Cleaner", "Event Planner", "Financial Advisor", "Funeral Home", "Insurance Agency", "Law Firm", "Mortgage Lender", "Photographer", "Print Shop", "Real Estate Agency", "Real Estate Agent", "Storage", "Travel Agency"] },
  { group: "Cars", categories: ["Auto Body Shop", "Auto Repair", "Car Dealer, New", "Car Dealer, Used", "Motorcycle Shop", "Oil Change", "Tire Shop"] },
  { group: "Family and Learning", categories: ["After-School Program", "Childcare", "Dance Studio", "Kids' Birthday Place", "Martial Arts School", "Music Lessons", "Preschool", "Private School", "Public School", "Summer Camp", "Swim Lessons", "Tutoring"] },
  { group: "Pets", categories: ["Dog Trainer", "Pet Boarding", "Pet Groomer", "Pet Store", "Veterinarian"] },
  { group: "Things to Do", categories: ["Annual Event", "Art Gallery", "Bowling Alley", "Campground", "Date Night", "Day Trip", "Golf Course", "Hiking Trail", "Hotel", "Museum", "Park", "Place to Take Visitors", "Playground", "Theater", "Wedding Venue"] },
  { group: "Community", categories: ["Best Place to Work", "Church or Faith Community", "Customer Service", "Librarian or Library", "Local Artist", "Local Band", "Locally Owned Business", "New Business", "Nonprofit", "Radio Station", "Teacher", "Volunteer Group"] },
];
export const READY_COUNT = READY.reduce((n, g) => n + g.categories.length, 0);

/** Smaller ready sets for the start page. */
export const SETS = {
  town: { name: "The whole town", text: `${READY.length} groups, ${READY_COUNT} categories`, groups: READY },
  food: { name: "Food and drink only", text: `2 groups, ${READY[0]!.categories.length + READY[1]!.categories.length} categories`, groups: READY.slice(0, 2) },
  small: { name: "A small first vote", text: "3 groups, 24 categories", groups: [
    { group: "Food and Drink", categories: ["Bakery", "Bar", "Breakfast", "Burger", "Coffee Shop", "Family Restaurant", "Ice Cream", "Pizza"] },
    { group: "Shops and Services", categories: ["Auto Repair", "Barbershop", "Florist", "Gift Shop", "Hair Salon", "Hardware Store", "Plumber", "Real Estate Agent"] },
    { group: "Life in Town", categories: ["Annual Event", "Dentist", "Gym", "Local Band", "Nonprofit", "Park", "Teacher", "Veterinarian"] },
  ] },
} as const;
export type SetId = keyof typeof SETS;
