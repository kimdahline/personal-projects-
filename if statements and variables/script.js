let fullName = "kimdahline";
let age = 17;
let married = false;
let favoriteNumber = 7;

// Show the variable values
document.getElementById("p1").textContent = `Your name is ${fullName}`;
document.getElementById("p2").textContent = `Your age is ${age}`;
document.getElementById("p3").textContent = `Are you married? ${married}`;
document.getElementById("p4").textContent =
  `Your favorite number is ${favoriteNumber + 3}`;

// Basic if...else
if (age >= 18) {
  document.getElementById("p5").textContent = "You are an adult";
} else {
  document.getElementById("p5").textContent = "You are not an adult";
}

// if...else if...else
let message;

if (age < 13) {
  message = "You are a child";
} else if (age < 18) {
  message = "You are a teenager";
} else {
  message = "You are an adult";
}

document.getElementById("p6").textContent = message;

// OR (||): age under 12 OR over 60 qualifies by age
if (age < 12 || age > 60) {
  document.getElementById("p7").textContent =
    "You qualify for a discount";
} else {
  document.getElementById("p7").textContent =
    "You are required to pay full price";
}

// AND (&&): age qualifies AND the person is married
if ((age < 12 || age > 60) && married === true) {
  document.getElementById("p8").textContent = "Discount confirmed";
} else {
  document.getElementById("p8").textContent = "No confirmed discount";
}

let numbers ="";
for(let count=1 ; count <=10 ; count++){
  console.log(count);
  numbers += count + " ";
}
document.getElementById("p9").textContent = `The numbers are ${numbers}`;


  
let count = 1;
while(count<100){
  console.log(count);
  numbers += count + " ";
}
document.getElementById("p10").textContent = `The numbers are ${numbers}`;
