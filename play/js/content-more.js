/* Words, questions and prompts for the six newer games. One entry per item. Add, remove or translate freely.
   Where every quiz answer was checked is in design/quiz-sources.md. */
(function (root) {
  'use strict';
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  /* Act It Out: things you can show with your body and no sound. */
  const ACT = {
    easy: {
      label: 'Easy',
      words: list(`brushing your teeth, a chicken, swimming, sleeping, a monkey, eating noodles, driving a car, an elephant, boxing, crying,
        riding a horse, a robot, washing your hair, fishing, a kangaroo, taking a photo, playing the drums, a snake, blowing out candles,
        climbing a ladder, a penguin, playing the guitar, sneezing, a crab, throwing a ball, putting on shoes, a tree in the wind,
        cooking, jumping rope, a cat, dancing, opening an umbrella, a frog, walking a dog, painting a wall, skiing, a lion, drinking hot soup,
        an airplane, reading a book, combing your hair, bowling`),
    },
    hard: {
      label: 'Tricky',
      words: list(`changing a baby’s diaper, walking on the Moon, a broken elevator, being stuck in traffic, a haunted house, threading a needle,
        an escalator, parallel parking, a mosquito in your bedroom, building a tent, a lifeguard, the dentist, moving a heavy sofa,
        a tightrope walker, stepping on gum, a washing machine, a movie director, milking a cow, a sword swallower, a vending machine,
        waiting for a late bus, an orchestra conductor, untangling cables, a spider web, trying to stay awake, a golf tournament,
        a magician, forgetting someone’s name, a roller coaster, wrapping a present, a tour guide, a slippery floor, a pillow fight,
        a scuba diver, opening a jar that won’t open, airport security, a snow globe, karaoke, an earthquake drill, a bank robbery movie`),
    },
    work: {
      label: 'Office',
      words: list(`a paper jam, a video call on mute, the coffee machine, a long meeting, running late, looking for your badge, a job interview,
        lunch in the microwave, a fire drill, signing a contract, a stapler, a forgotten password, office yoga, an elevator, a business trip,
        a Monday morning, shaking hands, a deadline, a slow computer, watering the office plant, a team photo, packing a suitcase,
        giving a speech, someone’s birthday cake, the last day before vacation, a swivel chair, a delivery, the security guard`),
    },
    xmas: {
      label: 'Christmas',
      words: list(`a snowman melting, Santa stuck in a chimney, a reindeer, decorating a tree, wrapping a present, an elf at work, ice skating,
        throwing a snowball, singing carols, opening a present you don’t like, a snow angel, a gingerbread house, untangling the lights,
        eating too much, a sleigh ride, carrying a Christmas tree home, hanging a stocking, peeking at your presents, an angel on top of a tree`),
    },
  };

  /* Hot Potato: say one, pass it on. Each topic needs plenty of answers. */
  const HOT = {
    home: {
      label: 'Everyday',
      words: list(`things in a fridge, animals with four legs, pizza toppings, things you find in a bathroom, countries, ice cream flavors, colors,
        things that are round, sports, things with wheels, breakfast food, girls' names, boys' names, things you take to the beach, vegetables,
        things in a school bag, board games and card games, musical instruments, things that fly, fruits, jobs, sea animals, things that are cold,
        movie titles, things you plug in, birds, things made of wood, cartoon characters, things in a kitchen drawer, words that rhyme with cat,
        cities, things that are green, desserts, clothes, things you lose all the time, insects, drinks, things you do before bed,
        things that smell bad, school subjects, farm animals, things you find in a park, superheroes, things that make noise`),
    },
    hard: {
      label: 'Tricky',
      words: list(`words with a double letter, things older than you, animals starting with S, countries starting with M, things with buttons,
        things you can’t buy, words that rhyme with day, things you find in a hospital, famous people called John, capital cities,
        things you should never say to your boss, five-letter words, things with a handle, food that starts with C, dog breeds, car brands,
        things that come in pairs, excuses for being late, rivers, things you can fold, TV shows, book titles, shoe types, things in space,
        reasons to cancel plans, things with holes in them, languages, inventions, things you say to a baby, world leaders`),
    },
    work: {
      label: 'Office',
      words: list(`things on a desk, reasons to have a meeting, things in the office kitchen, ways to start an email, job titles, things that run out of battery,
        excuses for being late, things in a meeting room, apps on your phone, things you do on a coffee break, lunch ideas, things with a password,
        things in a handbag or backpack, ways to say thank you, things you print, companies, places for a team outing, things made of paper,
        reasons to work from home, words people say too often at work, things you see on the way to work, office snacks`),
    },
    xmas: {
      label: 'Christmas',
      words: list(`things on a Christmas tree, Christmas food, gifts for a grandparent, Christmas movies, things that are red, winter clothes,
        things Santa carries, Christmas songs (just the title), things you wrap, things that sparkle, reindeer names, things made of chocolate,
        gifts under ten dollars, people you buy presents for, things you do in the snow, New Year’s resolutions, things that smell like Christmas`),
    },
  };

  /* Most Likely To: "Who is most likely to ...?" Always kind: nothing about looks, bodies, money or love lives. */
  const LIKELY = {
    home: {
      label: 'Everyday',
      words: lines(`miss their flight
        laugh at the wrong moment
        fall asleep during a movie
        talk to a stranger’s dog
        get lost with a map in their hand
        win a game show
        survive a week in the jungle
        sing in the shower
        eat the last slice
        become famous by accident
        forget why they walked into the room
        cry at a cartoon
        start dancing first
        befriend everyone on a plane
        burn toast
        adopt ten cats
        give the best speech
        reply three days later
        turn up an hour early
        know a random fact about anything
        lose their phone while holding it
        read the ending first
        win an argument with a robot
        become a mayor
        scream on a slow ride
        fix it with tape
        pack for every kind of weather
        order for the whole table
        tell the same story twice
        keep a secret forever
        spoil the surprise
        go to the moon
        have a messy bag with everything in it
        beat everyone at karaoke
        still be awake at 3 a.m.
        make friends with the neighbors
        name their car
        hide the good snacks
        take the group photo and cut off a head
        wave back at someone who wasn’t waving
        cheat at a board game
        write a book
        eat dessert first
        say “five more minutes” and mean an hour`),
    },
    work: {
      label: 'Office',
      words: lines(`talk while on mute
        reply all by accident
        know where the good pens are
        bring cake for no reason
        have forty browser tabs open
        fix the printer
        be early for everything
        name every plant in the office
        turn a short question into a workshop
        remember everyone’s birthday
        win the office quiz
        make the strongest coffee
        have a snack drawer
        organize the next team outing
        write the longest to-do list
        make a spreadsheet for their vacation
        laugh first in a serious meeting
        have the most colorful calendar
        know everyone’s name on day one
        rescue a presentation at the last minute
        forget their badge
        start a lunch club
        give the best high five
        find the typo
        have a spare charger
        send the perfect reaction picture
        go for a walk to think
        become a teacher
        calm everyone down
        give a talk on stage`),
    },
    xmas: {
      label: 'Christmas',
      words: lines(`shake every present to guess what it is
        start decorating in September
        fall asleep before midnight
        eat Santa’s cookies
        wrap a present really badly
        know every Christmas movie by heart
        buy all the gifts on the last day
        wear a Christmas sweater in July
        finish all the leftovers
        cry at a Christmas movie
        get stuck in the Christmas lights
        win a snowball fight
        sing carols in the supermarket
        keep the wrapping paper for next year
        believe they saw Santa
        make the best hot chocolate
        forget where they hid a present
        dance with the tree`),
    },
  };

  /* This or That: "left / right". Both sides should be tempting. */
  const pairs = (s) => lines(s).map(pair);
  function pair(line) {
    const [a, b, ...more] = line.split(' / ').map((x) => x.trim());
    return a && b && !more.length ? { w: `${a} / ${b}`, a, b } : null;
  }
  const THAT = {
    easy: {
      label: 'Everyday',
      words: pairs(`Beach / Mountains
        Sweet / Salty
        Morning / Night
        Cats / Dogs
        Pizza / Burger
        Summer / Winter
        Coffee / Tea
        Window seat / Aisle seat
        Sing / Dance
        Book / Movie
        Bath / Shower
        City / Countryside
        Call / Text
        Pancakes / Waffles
        Chocolate / Vanilla
        Fly / Be invisible
        Past / Future
        Sneakers / Slippers
        Sunrise / Sunset
        Rice / Noodles
        Cook / Wash the dishes
        Rain / Snow
        Comedy / Horror
        Stairs / Elevator
        Early / Late
        Ketchup / Mayonnaise
        Train / Plane
        Swimming pool / Ocean
        Board games / Video games
        Hotel / Tent
        Too hot / Too cold
        Front row / Back row
        Popcorn / Nachos
        Plan everything / Go with the flow
        Talk to animals / Speak every language
        Big party / Small dinner
        Crunchy / Creamy
        Sofa / Hammock
        Tacos / Sushi
        Sunglasses / Hat
        Never do laundry / Never wash dishes
        Save the best bite / Eat the best bite first`),
    },
    work: {
      label: 'Office',
      words: pairs(`Office / Home
        Email / Call
        Morning meeting / Afternoon meeting
        Pen / Keyboard
        Music on / Total silence
        Long lunch / Leave early
        Monday / Friday
        Open window / Air conditioning
        Two screens / One big screen
        To-do list / All in my head
        Sticky notes / Calendar
        Coffee / Tea
        Presenting / Listening
        Snack drawer / Lunch out
        Four long days / Five short days
        Emoji / Full sentences
        Clean desk / Creative mess
        Stairs / Elevator
        First to arrive / Last to leave
        Start now / Start tomorrow`),
    },
    xmas: {
      label: 'Christmas',
      words: pairs(`Christmas Eve / Christmas Day
        Real tree / Plastic tree
        Give / Receive
        White lights / Colored lights
        Star on top / Angel on top
        Ham / Turkey
        Hot chocolate / Eggnog
        Gift bag / Wrapping paper
        Snowman / Snowball fight
        Shop early / Shop on the last day
        Open one now / Wait for morning
        Christmas movie / Christmas songs
        Candy cane / Gingerbread
        Ugly sweater / Fancy outfit
        Stockings / Presents
        Stay home / Visit everyone
        Elf / Reindeer
        Fruitcake / Cookies`),
    },
  };

  /* Quiz Night: "question | right answer | wrong | wrong | wrong". The game mixes the order. */
  const quiz = (s) => lines(s).map(question);
  function question(line) {
    const [w, ...a] = line.split('|').map((x) => x.trim());
    return w && a.length === 4 && a.every(Boolean) && new Set(a.map((x) => x.toLowerCase())).size === 4 ? { w, a } : null;
  }
  const QUIZ = {
    easy: {
      label: 'Easy',
      words: quiz(`How many legs does a spider have? | 8 | 6 | 10 | 12
        What color do you get when you mix blue and yellow paint? | Green | Purple | Orange | Brown
        Which animal is the tallest in the world? | Giraffe | Elephant | Ostrich | Camel
        How many days are in a leap year? | 366 | 365 | 364 | 360
        Which planet is closest to the Sun? | Mercury | Venus | Mars | Jupiter
        What do honeybees make? | Honey | Milk | Silk | Butter
        How many sides does a hexagon have? | 6 | 5 | 7 | 8
        Which ocean is the largest? | Pacific | Atlantic | Indian | Arctic
        How many minutes are in two hours? | 120 | 100 | 90 | 160
        Which of these birds cannot fly? | Penguin | Owl | Parrot | Swan
        What is a baby frog called? | Tadpole | Cub | Chick | Calf
        Which fruit is dried to make raisins? | Grapes | Plums | Dates | Cherries
        What is the fastest land animal? | Cheetah | Lion | Horse | Greyhound
        What shape is a stop sign in most countries? | Octagon | Circle | Triangle | Square
        How many strings does a violin have? | 4 | 5 | 6 | 8
        Which month has the fewest days? | February | April | June | November
        What is the largest animal on Earth? | Blue whale | Elephant | Giant squid | Whale shark
        How many zeros are in one million? | 6 | 5 | 7 | 9
        What is the main ingredient of guacamole? | Avocado | Cucumber | Peas | Broccoli
        Which country is shaped like a boot? | Italy | Spain | Greece | Portugal
        How many keys does a standard piano have? | 88 | 76 | 64 | 100
        What do giant pandas mostly eat? | Bamboo | Fish | Honey | Ants
        Which star is closest to Earth? | The Sun | The North Star | Sirius | Proxima Centauri
        On which continent is most of Egypt? | Africa | Asia | Europe | South America
        What does a thermometer measure? | Temperature | Weight | Speed | Distance
        How many cards are in a standard deck, without jokers? | 52 | 50 | 54 | 48
        What is the capital of France? | Paris | Lyon | Nice | Marseille
        What do you call a group of lions? | A pride | A flock | A school | A swarm
        Which animal has black and white stripes? | Zebra | Cheetah | Giraffe | Moose
        How many players does a soccer team have on the field at kickoff? | 11 | 10 | 9 | 12
        How many centimeters are in one meter? | 100 | 10 | 1,000 | 60
        What is the highest mountain above sea level? | Mount Everest | K2 | Kilimanjaro | Mount Fuji
        Which gas do plants take from the air to make their food? | Carbon dioxide | Oxygen | Helium | Hydrogen
        Which sea animal has eight arms? | Octopus | Starfish | Crab | Dolphin
        What is a baby kangaroo called? | Joey | Kitten | Foal | Lamb
        Which fruit has its seeds on the outside? | Strawberry | Kiwi | Watermelon | Apple
        How many letters are in the English alphabet? | 26 | 24 | 25 | 28
        What do you use to see things that are very small? | Microscope | Telescope | Periscope | Compass`),
    },
    hard: {
      label: 'Tricky',
      words: quiz(`What is the capital of Australia? | Canberra | Sydney | Melbourne | Perth
        What is the chemical symbol for gold? | Au | Ag | Go | Gd
        How many bones does an adult human usually have? | 206 | 186 | 226 | 306
        Which planet has the shortest day? | Jupiter | Earth | Mars | Neptune
        How many hearts does an octopus have? | 3 | 1 | 2 | 8
        Which country has the most lakes? | Canada | Finland | Russia | Brazil
        What is the smallest country in the world by area? | Vatican City | Monaco | San Marino | Nauru
        Who painted the Mona Lisa? | Leonardo da Vinci | Michelangelo | Raphael | Rembrandt
        What is the largest hot desert in the world? | Sahara | Gobi | Kalahari | Arabian
        What is the longest bone in the human body? | Thigh bone | Shin bone | Upper arm bone | Collarbone
        In which year did people first walk on the Moon? | 1969 | 1959 | 1972 | 1965
        Which gas makes up most of the air we breathe? | Nitrogen | Oxygen | Carbon dioxide | Argon
        Which is the only mammal that can truly fly? | Bat | Flying squirrel | Sugar glider | Flying lemur
        What is the capital of Canada? | Ottawa | Toronto | Vancouver | Montreal
        Which country gave the Statue of Liberty to the United States? | France | Britain | Italy | Spain
        Which country has the most time zones, counting its overseas territories? | France | Russia | United States | China
        What was the first artificial satellite in space? | Sputnik 1 | Explorer 1 | Vostok 1 | Telstar 1
        Which part of its plant is saffron made from? | The flower | The root | The leaf | The seed
        Which planet is the largest in our solar system? | Jupiter | Saturn | Neptune | Uranus
        About how long does sunlight take to reach Earth? | 8 minutes | 8 seconds | 8 hours | 8 days
        Which metal is liquid at room temperature? | Mercury | Lead | Tin | Zinc
        What is the longest river in Africa? | Nile | Congo | Niger | Zambezi
        Which city lies on two continents? | Istanbul | Cairo | Athens | Dubai
        How many teeth does a full set of adult human teeth have? | 32 | 28 | 30 | 36
        Which animal has fingerprints that look very much like ours? | Koala | Raccoon | Sloth | Otter
        Which city hosted the first modern Olympic Games, in 1896? | Athens | Paris | London | Rome
        Which of these has the most strings? | Concert harp | Guitar | Cello | Banjo
        What is the only even prime number? | 2 | 4 | 6 | 10
        At how many degrees Fahrenheit does water freeze? | 32 | 0 | 100 | 212
        Which bird lays the largest eggs? | Ostrich | Emu | Eagle | Albatross
        Who wrote Romeo and Juliet? | William Shakespeare | Charles Dickens | Jane Austen | Mark Twain
        How many hours are in a week? | 168 | 144 | 156 | 172
        What do you call a word that reads the same backwards? | Palindrome | Anagram | Synonym | Acronym
        What is the largest organ inside the human body? | Liver | Brain | Heart | Stomach
        How many legs does a lobster have, counting its claws? | 10 | 8 | 6 | 12
        What is the hardest natural mineral? | Diamond | Quartz | Topaz | Ruby
        How many small squares are on a chessboard? | 64 | 49 | 81 | 100
        Which blood type can be given to almost anyone in an emergency? | O negative | AB positive | A positive | B negative`),
    },
    world: {
      label: 'Food and places',
      words: quiz(`Which country does paella come from? | Spain | Mexico | Italy | Portugal
        Which country does kimchi come from? | Korea | Japan | Vietnam | Thailand
        What is tofu made from? | Soybeans | Rice | Potatoes | Coconut
        What is hummus mostly made from? | Chickpeas | Lentils | Eggplant | Peas
        Which country has a maple leaf on its flag? | Canada | Norway | Japan | Switzerland
        Which of these countries has more than 7,000 islands? | The Philippines | Cuba | Madagascar | Sri Lanka
        In which country is Machu Picchu? | Peru | Mexico | Chile | Bolivia
        In which country is the Taj Mahal? | India | Iran | Pakistan | Turkey
        Which herb makes classic pesto green? | Basil | Mint | Parsley | Oregano
        Which language do most people in Brazil speak? | Portuguese | Spanish | English | French
        Which city is known as the birthplace of pizza? | Naples | Rome | Milan | Venice
        On which continent is the country of Chad? | Africa | Asia | South America | Europe
        The Great Barrier Reef is off the coast of which country? | Australia | Fiji | Indonesia | Mexico
        Which nut is used to make marzipan? | Almond | Walnut | Cashew | Hazelnut
        What is the capital of the Netherlands? | Amsterdam | Rotterdam | The Hague | Utrecht
        Which plant does chocolate come from? | Cacao | Coffee | Vanilla | Sugar cane
        In which country is the ancient city of Petra? | Jordan | Egypt | Greece | Morocco
        Which U.S. state is made up entirely of islands? | Hawaii | Alaska | Florida | Rhode Island
        In which salty lake do people float without trying? | Dead Sea | Lake Victoria | Lake Como | Loch Ness
        What is the currency of Thailand? | Baht | Peso | Rupee | Dong
        What grain is traditional couscous made from? | Wheat | Rice | Corn | Oats
        Which country shares the longest land border with the United States? | Canada | Mexico | Russia | Cuba
        What is the currency of Japan? | Yen | Won | Yuan | Ringgit
        Which country was once called Siam? | Thailand | Vietnam | Myanmar | Malaysia`),
    },
    xmas: {
      label: 'Christmas',
      words: quiz(`How many reindeer pull Santa’s sleigh, counting Rudolph? | 9 | 8 | 10 | 12
        Which country sends London a Christmas tree for Trafalgar Square every year? | Norway | Sweden | Finland | Canada
        If you count every gift in every verse of The Twelve Days of Christmas, how many are there? | 364 | 78 | 144 | 365
        Which plant do people kiss under at Christmas? | Mistletoe | Holly | Ivy | Fern
        In which country did the modern Christmas tree tradition start? | Germany | Norway | France | Russia
        Where does the poinsettia plant come from? | Mexico | Spain | Italy | India
        Who wrote A Christmas Carol? | Charles Dickens | Mark Twain | Jane Austen | Lewis Carroll
        What is the grumpy old man in A Christmas Carol called? | Ebenezer Scrooge | Oliver Twist | Bob Cratchit | Sherlock Holmes
        What do many families in Japan eat at Christmas? | Fried chicken | Roast beef | Lasagna | Fish and chips
        In which month does the Christmas season start in the Philippines? | September | October | November | December
        Who wrote the music for The Nutcracker? | Tchaikovsky | Mozart | Beethoven | Bach
        Which country does panettone, the sweet Christmas bread, come from? | Italy | Spain | Germany | Greece
        On which date is Boxing Day? | December 26 | December 24 | December 31 | January 1
        How many arms does a typical snowflake have? | 6 | 5 | 8 | 4
        The parol, a star-shaped Christmas lantern, comes from which country? | The Philippines | Mexico | India | Thailand
        In which of these countries is Christmas in the summer? | Australia | Canada | Japan | Norway
        The real Saint Nicholas was a bishop in what is now which country? | Turkey | Finland | Germany | Russia
        What lit up Christmas trees before electric lights? | Candles | Mirrors | Fireflies | Glow sticks
        Gold, frankincense and what else did the wise men bring? | Myrrh | Silver | Silk | Honey
        On which island in the Indian Ocean do millions of red crabs march to the sea? | Christmas Island | Easter Island | Madagascar | Sri Lanka`),
    },
  };

  const api = { ACT, HOT, LIKELY, THAT, QUIZ, pair, question };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CONTENT_MORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
