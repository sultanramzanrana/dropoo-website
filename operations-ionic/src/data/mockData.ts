export type Role = 'customer' | 'vendor' | 'rider' | 'admin';

export const vendors = [
  {
    id: 'hadia',
    name: "Hadia's Kitchen",
    type: 'Home Kitchen',
    area: 'J2 Johar Town',
    rating: 4.9,
    time: '35-45 min',
    commission: '8%',
    items: [
      { name: 'Chicken Biryani', price: 450 },
      { name: 'Daal Chawal Thali', price: 380 },
      { name: 'Weekly Lunch Plan', price: 2400 },
    ],
  },
  {
    id: 'homely',
    name: 'Homely Bites',
    type: 'Home Kitchen',
    area: 'Johar Town',
    rating: 4.8,
    time: '30-40 min',
    commission: '8%',
    items: [
      { name: 'Home Roti and Vegetables', price: 350 },
      { name: 'Chicken Qorma Meal', price: 620 },
    ],
  },
  {
    id: 'crumbs',
    name: 'Crumbs The Bakers',
    type: 'Bakery',
    area: 'Johar Town',
    rating: 4.9,
    time: 'Pre-order',
    commission: '8%',
    items: [
      { name: 'Sourdough Loaf', price: 850 },
      { name: 'Banana Bread', price: 650 },
    ],
  },
];

export const liveOrders = [
  { id: 'DRP-1001', vendor: "Hadia's Kitchen", customerArea: 'J Block', status: 'Preparing', total: 1169, riderPay: 150, cod: 1169 },
  { id: 'DRP-1002', vendor: 'Homely Bites', customerArea: 'H Block', status: 'Rider Assigned', total: 789, riderPay: 120, cod: 789 },
  { id: 'DRP-1003', vendor: 'Crumbs The Bakers', customerArea: 'G Block', status: 'Confirmation Pending', total: 1049, riderPay: 150, cod: 1049 },
];

export const adminStats = [
  { label: 'Orders Today', value: '37' },
  { label: 'COD Reconciled', value: '100%' },
  { label: 'On-time', value: '92%' },
  { label: 'Failed/Refused', value: '2.7%' },
];
