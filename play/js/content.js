/* Word lists. One entry per item. Add, remove or translate freely. */
(function (root) {
  'use strict';
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  const SONG = {
    easy: {
      label: 'Everyday',
      words: list(`love, baby, night, dance, heart, happy, rain, sun, star, dream, home, girl, boy, time, eyes, hello, goodbye, world,
        fire, sky, moon, summer, friend, music, sing, smile, blue, beautiful, tonight, forever, water, river, road, car, crazy,
        party, morning, light, hand, kiss, fly, run, rock, sweet, lonely, angel, somebody, everybody, tomorrow, yesterday,
        sorry, cry, roll, walk, wait, stay, stop, money, king, queen`),
    },
    hard: {
      label: 'Tricky',
      words: list(`mirror, umbrella, bridge, diamond, thunder, window, telephone, shadow, paper, train, mountain, ocean, gold, silver,
        number, letter, picture, radio, coffee, shoes, dress, sugar, honey, wings, ghost, monster, hero, soldier, stranger,
        city, street, island, garden, rose, wind, storm, lightning, ice, jungle, tiger, lion, bird, butterfly, doctor, teacher,
        birthday, Friday, Sunday, Monday, midnight, magic, secret, story, broken, rainbow, circle, seven, thousand, perfect, breathe`),
    },
    love: {
      label: 'Love songs',
      words: list(`love, heart, forever, kiss, hold, together, always, miss, darling, honey, arms, marry, promise, alone, need,
        falling, crazy, true, touch, eyes, lips, romance, desire, tears, sweetheart, only, beside, dreaming, believe, beautiful,
        lover, someone, first, lucky, soul, stay, feeling, without, yours, mine`),
    },
    xmas: {
      label: 'Christmas',
      words: list(`Christmas, snow, bells, Santa, merry, sleigh, winter, white, silent, holy, angels, star, reindeer, tree, gift,
        drummer, jingle, joy, king, night, red, nose, mistletoe, home, bright, year, wish, frosty, chimney, December,
        manger, peace, baby, town, sing, ride, cold, toys, happy, midnight`),
    },
  };

  /* Yes, No, Maybe: "category: word, word" keeps the clue label next to its words. */
  const cats = (obj) => Object.entries(obj).flatMap(([cat, s]) => list(s).map((w) => ({ w, cat })));
  const YNM = {
    easy: {
      label: 'Easy',
      words: cats({
        Animal: 'dog, cat, elephant, monkey, shark, chicken, frog, giraffe, penguin, snake, butterfly, cow, crocodile, rabbit, horse',
        Food: 'pizza, ice cream, banana, rice, egg, chocolate, burger, noodles, watermelon, cheese, popcorn, birthday cake',
        'Around the house': 'toothbrush, pillow, spoon, television, broom, umbrella, bathtub, fridge, key, sofa, clock, mirror',
        Place: 'beach, school, airport, zoo, hospital, playground, supermarket, cinema, farm, library',
        Person: 'doctor, teacher, firefighter, chef, pilot, grandma, baby, king, clown, dentist',
      }),
    },
    hard: {
      label: 'Tricky',
      words: cats({
        Animal: 'octopus, peacock, jellyfish, flamingo, squirrel, hedgehog, mosquito, camel, owl, seahorse',
        Food: 'garlic, sushi, pineapple, honey, mushroom, pancakes, cinnamon, avocado, sandwich, lollipop',
        Thing: 'parachute, compass, lighthouse, trophy, anchor, telescope, candle, passport, treasure map, robot, elevator, microphone',
        Place: 'desert, volcano, space station, castle, museum, North Pole, Eiffel Tower, waterfall, submarine, the Moon',
        Person: 'magician, astronaut, referee, pirate, detective, lifeguard, photographer, tour guide, ninja, mermaid',
        Activity: 'karaoke, camping, bowling, surfing, sleepwalking, yoga, fishing, wedding, hide and seek, haircut',
      }),
    },
    work: {
      label: 'Office',
      words: cats({
        'On the desk': 'stapler, keyboard, sticky notes, headphones, coffee mug, calculator, webcam, calendar, USB stick, desk lamp',
        'Around the office': 'printer, whiteboard, elevator, meeting room, vending machine, coffee machine, swivel chair, reception desk, parking space, water cooler',
        'Work life': 'deadline, lunch break, video call, overtime, job interview, password, day off, promotion, team building, commute',
        Person: 'intern, manager, accountant, receptionist, security guard, designer, client, new hire, boss, delivery rider',
      }),
    },
    xmas: {
      label: 'Christmas',
      words: cats({
        Character: 'Santa Claus, snowman, elf, reindeer, gingerbread man, angel, carol singer, the Grinch',
        Thing: 'Christmas tree, stocking, sleigh, candy cane, wreath, wrapping paper, jingle bell, star, chimney, snowflake, present, ornament',
        Food: 'fruitcake, roast turkey, hot chocolate, Christmas ham, cookies and milk',
        Activity: 'opening presents, singing carols, gift exchange, building a snowman, midnight snack, last-minute shopping',
      }),
    },
  };

  const BRING = {
    home: {
      label: 'Around the house',
      words: list(`a sock, a spoon, something blue, a toothbrush, a pillow, a photo of someone in this room, something round,
        a hat, a book with a red cover, something that makes noise, an umbrella, a roll of toilet paper, something older than you,
        a banana or any fruit, a phone charger, something soft, a coin, a belt, two shoes that don't match, something with a zip,
        a toy, something that smells nice, a pen that works, a towel, something with today's date on it, a remote control,
        something green, a bag, a cup with a handle, something you can wear on your head, a plastic bottle, something smaller than a coin,
        a T-shirt with writing on it, something that starts with the letter B, a deck of cards or a board game, a blanket,
        something striped, an empty box, a hair tie, something shiny, a postcard or greeting card, a magnet,
        something with an animal on it, a grocery receipt, something made of wood, a pair of sunglasses, something yellow,
        a teammate wearing slippers, the oldest person on your team, something from another country`),
    },
    work: {
      label: 'Around the office',
      words: list(`a pen, a coffee mug, a sticky note with a smiley face on it, a stapler, something blue, an ID badge, a notebook,
        a phone charger, something with the company name on it, a business card, a paper clip, a snack, a reusable water bottle,
        headphones, a marker, something with a zip, a photo of someone's pet, a coin, a jacket, something round, a calculator,
        a paper airplane you just made, two people with the same birth month, someone who started this year, a tissue,
        something green, an envelope, a teammate wearing glasses, something that starts with the letter C, a ruler,
        the tallest person on your team, a key ring, something with today's date on it, a lip balm, an empty cup, something striped,
        three different pens, a book, someone who came by bike or bus, a bag, something shiny, a teammate wearing white shoes`),
    },
    xmas: {
      label: 'Christmas',
      words: list(`something red and something green, a Christmas ornament, wrapping paper or a gift bag, a ribbon, something that jingles,
        a Christmas card, something shaped like a star, a cookie or anything sweet, a sock big enough for a present,
        something Santa would wear, something gold, a teammate wearing red, a paper snowflake you just made,
        something you'd leave out for Santa, something that lights up, someone who can sing a carol right now,
        a gift tag, something white and fluffy`),
    },
  };

  /* What the sign answers in the Party Box. [the answer, does it mean yes, no or maybe] */
  const ANSWERS = [
    ['Oh, yes', 'yes'], ['It’s on!', 'yes'], ['Obviously', 'yes'], ['Yes, but be quick', 'yes'], ['The lights say yes', 'yes'], ['Go for it', 'yes'],
    ['Nope', 'no'], ['Not tonight', 'no'], ['Absolutely not', 'no'], ['Nice try', 'no'], ['The lights say no', 'no'],
    ['Maybe', 'maybe'], ['Ask again after snacks', 'maybe'], ['Ask the host', 'maybe'], ['Only if you dance', 'maybe'], ['Who’s asking?', 'maybe'],
  ];

  const api = { SONG, YNM, BRING };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.CONTENT = api; root.ANSWERS = ANSWERS; }
})(typeof window !== 'undefined' ? window : globalThis);
