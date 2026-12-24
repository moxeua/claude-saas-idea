/**
 * Words that show up in award categories ("Best burger", "Family dentist") far more than in business names.
 * Used only to tell a list of categories from a list of businesses.
 */
export const CATEGORY_WORDS = new Set(
  `accountant acupuncture agency agent airport alterations antique antiques apartment apartments appetizer appetizers appliance appliances architect art artist asian assisted
  attorney auction audiologist author auto bagel bagels baker bakery band bands bank barber barbecue barbeque barbershop bar bars bartender bathroom bbq beauty bed beer bike boba
  boutique bowling bread breakfast brewery brunch budget builder burger burgers burrito business butcher cafe cake cakes camp candy car caterer caterers catering charity cheese cheeseburger
  cheesesteak chef childcare children childrens chinese chiropractor chocolate church class cleaner cleaners cleaning clothing club cocktail cocktails coffee college comedy company
  concert consignment contractor contractors cookies cosmetic counselor credit cuisine cupcake cupcakes customer dance date daycare deal deli delivery dental dentist dentists dermatologist
  dessert desserts dining dinner dish dive doctor dog donut donuts doughnut drink drinks drive dry electrician electricians elementary employer entertainment ethnic event events exterminator
  eye eyewear facial family farm farmers fast festival financial fine firm fish fishing fitness floor flooring florist flowers food french fried fries frozen fun funeral furniture gallery
  garage garden gelato gift gifts glass golf gourmet greek grill grocery groomer gutter gym hair haircut handyman happy hardware health healthy hearing heating high hike hiking hobby home
  honey hospital hospice hot hotel hvac ice indian insurance interior investment italian jewelry jeweler juice karate kids kitchen landscaper landscaping laser late latte laundromat law lawn
  lawyer liquor live living local lodging lunch mani manicure margarita market martial massage meal meals meat mechanic med medical medspa menu mexican middle milkshake mortgage motorcycle
  moving museum music musician nail nails neighborhood new nightclub nightlife nonprofit nursery nursing office oil ophthalmologist optical optician optometrist orthodontist orthopedic outdoor
  oysters painter painters painting park parks party pasta pastries pastry patio pediatric pediatrician pedicure pest pet pharmacist pharmacy photographer photography physical physician pick
  picnic pie pilates pizza pizzeria place plant plastic playground plumber plumbers plumbing podcast pool pork preschool price principal private property pub public radio ramen real realtor
  remodeler remodeling rental repair resort restaurant restaurants retail retirement ribs romantic roofer roofers roofing running salad salon salsa sandwich sandwiches school seafood senior
  service services shoe shoes shop shopping sign small smoke soul soup spa specialty sports spot steak steakhouse steaks storage store street style sub summer supermarket surgeon sushi swim
  taco tacos tailor takeout tan tanning tattoo tax tea teacher team thai theater theatre therapist therapy thrift tire tires tourist towing toy toys travel tree trivia truck university urgent
  used vegan vegetarian vet veterinarian veterinary vape venue view vietnamese vintage waffles waiter waitress walk waxing weather wedding weekend weight wine winery wings women womens workout yoga
  accounting adult advisor bookstore cannabis carpet chicken coach community cosmetology design dispensary education facility gymnastics hamburger installation lakes lobster marina nacho
  organization painter personality physical planner produce rehabilitation shopping solar spirits stylist tour trail trainer tutoring vacation volunteer window windows workplace podiatrist psychiatrist cardiologist pedodontist orthodontist surgery hardware bagels appetizer hospitality bed breakfast wing meatballs sauce poke dumplings facelift botox lash brows kennel boarding daycare aquarium hvac roofer solar pools gutters septic towing locksmith movers realtors mortgage lender banks union insurance planner accountant cpa museum gallery festival parade playground splash golf marina pier beach campground distillery cidery pub taproom karaoke dj`.split(/\s+/),
);

/** Lines that belong to the page around the list, not to the list. */
export const JUNK =
  /^(?:\W*(?:paid |- )?advertisement.*|advertise(?: with (?:us|the)\b.*)?|page \d+(?: of \d+)?|(?:(?:best|kind|warm) )?regards,?|(?:best|warm) wishes,?|categor(?:y|ies)|thank(?:s| you)\b.*\b(?:readers|voters|voted|voting|sponsors|everyone)\b.*|\(?ties?\)?|back to .*|share (?:this|on|to)\b.*|like this:?|sponsored.*|share|tweet|print|email|save|menu|search|subscribe(?: (?:today|now|here|to)\b.*)?|sign (in|up)|log ?in|follow us|related( articles| posts)?|read more|more|view (all|more)|click here|photo(graph)?s?( by| courtesy| credit)?\b.*|.{3,40} area|image (by|via|courtesy)\b.*|credit:.*|by [A-Z][\w.]+ [A-Z][\w.-]+|published.*|updated.*|posted.*|next|previous|contents?|close|open|yes|no|and|or|the|visit website|(?:various|multiple|several) locations\.?|voting (?:closed|now|open).*|coming soon|last voted.*|view results.*|see history.*|(?:https?:\/\/)?(?:www\.)?[\w-]+\.(?:com|net|org|biz|us|info)\S*|\d+(?!\d|(?:st|nd|rd|th)\b)[\w.-]* .*\b(?:st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|hwy|highway|ln|lane|way|pkwy|parkway|suite|ste|loop|ct|court|pl|plaza|pike|trail|sq|broadway|n\.?[ew]\.?|s\.?[ew]\.?)\b\.?.*|credit:.*|website|directions|map|call|phone|facebook|instagram|twitter|x|tiktok|linkedin|pinterest|copyright.*|©.*|\d{1,2}:\d{2}.*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4}.*)$/i;
