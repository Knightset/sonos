// Words for the rhyme game. Each line is one sound: every word on it rhymes with the others.
const split = (t) => t.trim().split('\n').map((l) => l.trim().split(/,\s*/));
export const RHYMES = {
  easy: split(`
    cash, stash, flash, crash, splash, trash, dash, smash
    money, honey, funny, sunny, bunny, runny
    night, fight, light, bite, kite, tight, right, height
    game, fame, name, flame, shame, blame, lame, same
    day, play, stay, pay, way, spray, delay, okay
    car, star, bar, far, guitar, jar, scar
    street, beat, heat, feet, meat, seat, sweet, repeat
    phone, alone, throne, bone, stone, cone, zone, clone
    cat, hat, rat, bat, flat, chat, splat, mat
    train, brain, rain, chain, pain, plane, drain, lane
    door, floor, score, war, store, more, snore, four
    ring, king, sing, swing, string, thing, wing, bling
    cake, snake, lake, fake, shake, break, steak, mistake
    boss, sauce, toss, cross, floss, loss
    pop, stop, drop, shop, hop, mop, cop, top
    fly, sky, pie, high, cry, eye, tie, goodbye
    gold, cold, old, hold, sold, bold, told
    cheese, knees, breeze, freeze, please, bees, keys, sneeze
    head, bed, bread, red, dead, thread, shed, spread
    spoon, moon, cartoon, balloon, raccoon, soon, tune
    rock, clock, sock, block, lock, shock, knock
    face, place, space, race, chase, base, lace
    tree, bee, key, ski, free, knee, tea, sea
    lunch, punch, crunch, bunch, munch, hunch
    duck, truck, luck, stuck, buck, puck
    jump, bump, dump, pump, grump, lump
    chill, grill, bill, hill, thrill, drill, pill
    toast, ghost, most, coast, roast, post, boast
    dog, fog, frog, log, jog, hog
    boat, goat, coat, throat, note, float, quote
    hair, bear, chair, stair, stare, square, dare, scare
    table, cable, label, stable, unable
    nose, toes, clothes, rose, pose, froze, hose`),
  medium: split(`
    later, hater, waiter, crater, traitor, skater, dictator
    pressure, treasure, measure, pleasure
    danger, stranger, ranger, manger
    paper, vapor, skyscraper, caper
    broken, spoken, token, woken, outspoken
    dirty, thirty, flirty
    station, vacation, location, nation, foundation, conversation
    fighter, writer, lighter, tighter, brighter, all-nighter
    thunder, wonder, under, blunder, plunder
    butter, gutter, stutter, clutter, mutter
    teacher, preacher, creature, feature, bleacher
    battle, cattle, rattle, tattle, Seattle
    winner, dinner, beginner, thinner, spinner
    trouble, bubble, double, stubble, rubble
    cookie, rookie, bookie
    slapping, napping, rapping, tapping, clapping, snapping
    matter, batter, fatter, splatter, chatter, platter, ladder
    handle, candle, scandal, sandal, vandal
    juggle, struggle, smuggle, snuggle
    motion, ocean, potion, lotion, devotion
    tricky, sticky, picky, Mickey, icky
    imposter, roster, foster, defroster
    basement, pavement, statement, placement
    city, pretty, witty, kitty, gritty, pity
    heaven, seven, eleven, Kevin
    fire, wire, liar, tire, choir, desire
    power, shower, flower, tower, hour, sour
    ceiling, feeling, stealing, dealing, healing, peeling
    rocket, pocket, socket, locket
    muscle, hustle, tussle, rustle, Russell
    famous, shameless, nameless, blameless
    static, attic, dramatic, automatic, fanatic, acrobatic
    sleepy, creepy, weepy, tepee
    drama, llama, pajama, your mama, Bahama
    baker, maker, taker, faker, shaker, acre
    lazy, crazy, daisy, hazy, Swayze
    collar, dollar, scholar, holler
    tickle, pickle, nickel, sickle
    jealous, zealous, tell us, fellas
    computer, scooter, commuter, tutor, shooter`),
  hard: split(`
    spaghetti, confetti, ready, sweaty, machete, already
    electricity, publicity, simplicity, authenticity
    vegetarian, librarian, barbarian, veterinarian
    celebration, hesitation, imagination, transportation, operation
    refrigerator, terminator, commentator, generator, calculator
    dynamite, satellite, overnight, appetite, parasite, copyright
    tap dance, underpants, fire ants, second chance, great romance
    platypus, all of us, giant octopus, double-decker bus
    gorilla, vanilla, Godzilla, Manila, chinchilla
    mechanic, titanic, panic, organic, volcanic
    velociraptor, chiropractor, contractor, tractor, X factor, actor
    millionaire, polar bear, teddy bear, everywhere, underwear, dragon's lair
    karaoke, hokey pokey, okey-dokey, smoky
    banana, bandana, Montana, Savannah, Havana
    mosquito, burrito, incognito, Dorito
    submarine, limousine, trampoline, magazine, guillotine, quarantine
    dictionary, ordinary, legendary, military, imaginary
    chandelier, engineer, souvenir, pioneer, atmosphere
    motorcycle, recycle, unicycle, Michael
    masterpiece, golden fleece, Greece, police, release
    kangaroo, barbecue, interview, avenue, déjà vu
    alligator, investigator, regulator, elevator, procrastinator`),
};

// Rhyme schemes. Lines with the same letter rhyme. The example is shown in the lobby.
export const SCHEMES = {
  AABB: { name: 'Pairs (AABB)', about: 'Two lines rhyme, then the next two.', show: [['I missed the bus so I ran in the', 'rain'], ['Shoes full of water, I can’t', 'complain'], ['Showed up late but I walked in', 'proud'], ['Dripping on the floor and I’m rapping out', 'loud']], first: [['Rain', 'on my shoes and I’m late for the bus'], ['Pain', 'in my toe but I don’t make a fuss'], ['Proud', 'of my hat with the big yellow flower'], ['Loud', 'in the street for the next half an hour']] },
  ABAB: { name: 'Back and forth (ABAB)', about: 'Every other line rhymes.', show: [['Woke up at noon with a crown on my', 'head'], ['Burnt all the toast but I ate it with', 'pride'], ['Wrote half a verse while I sat on the', 'bed'], ['Rapped it out loud to the pigeons', 'outside']], first: [['Head', 'full of rhymes and a mouthful of toast'], ['Side', 'of my bed is where I rap the most'], ['Bread', 'in the toaster, it’s burning again'], ['Ride', 'to the shop and I’m back here by ten']] },
  ABBA: { name: 'Sandwich (ABBA)', about: 'The outside lines rhyme, and so do the two in the middle.', show: [['My grandma can rap and she’s sharp as a', 'knife'], ['She battles the neighbors for bingo and', 'fun'], ['Knocks out the whole room before I’ve', 'begun'], ['Been dropping these bars for the whole of her', 'life']], first: [['Knife', 'in the butter and jam on my nose'], ['Fun', 'is a nap in my oversized clothes'], ['Run', 'if my grandma picks up the mic'], ['Life', 'is a hill and I don’t own a bike']] },
  AAAA: { name: 'One rhyme (AAAA)', about: 'Four lines in a row, all on the same sound.', show: [['Rolled out of bed at a quarter to', 'ten'], ['Lost my left shoe and I lost it', 'again'], ['Borrowed a boot from my buddy named', 'Ben'], ['Now I walk in circles like a dizzy old', 'hen']], first: [['Ten', 'in the morning, I’m still in my bed'], ['Pen', 'in my hand and a beat in my head'], ['Hen', 'on the lawn and she’s giving me looks'], ['Then', 'she walks in and she reads all my books']] },
  AABA: { name: 'The switch (AABA)', about: 'The third line breaks away, then the rhyme comes back.', show: [['Got a new hat and it’s covered in', 'gold'], ['Bought it on sale, it was already', 'old'], ['Wind took it off and it flew down the', 'street'], ['Now my head’s chilly but my story’s', 'told']], first: [['Gold', 'on my hat and I’m feeling so fly'], ['Cold', 'is the wind as it whistles on by'], ['Street', 'full of people, they’re stopping to stare'], ['Told', 'them my hat flew away in the air']] },
  ABCB: { name: 'Every second line (ABCB)', about: 'Only lines two and four rhyme. The easiest one.', show: [['I ordered a pizza with nothing on', 'top'], ['The guy at the counter just stared at my', 'face'], ['I told him I’m keeping it simple', 'today'], ['He threw in some olives and gave me some', 'space']], first: [['Top', 'of the pizza has nothing on it'], ['Face', 'of the waiter says what did I get'], ['Cheese', 'would be nice but I’m keeping it plain'], ['Space', 'on the plate and I’m ordering again']] },
  NONE: { name: 'No rhymes', about: 'Random words. Make it work.', show: [['I packed my whole bag and I brought a', 'giraffe'], ['He’s eating the curtains and wearing my', 'socks'], ['We drove to the beach in a rusty old', 'van'], ['And nobody asked me a single', 'question']], first: [['Giraffe', 'in the kitchen, he’s eating my lunch'], ['Socks', 'on his horns and he’s starting to munch'], ['Van', 'full of hay and we’re off to the sea'], ['Question', 'is who will be driving, not me']] },
};
