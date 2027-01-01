const fruits =[
    {name:"apple", color:"red",calories:95},
    {name:"orange", color:"orange", calories:"45"},
    {name:"banana", color:"yellow", calories:"105"},
    {name:"coconut", color:"white", calories:"95"},
    {name:"pineapple", color:"yellow", calories:"65"}
]

// How to access an element in array of objects
//console.log(fruits[0].name);
//console.log(fruits[1].name);

// To add a new element we use the push
//fruits.push({name:"grapes", color:"purple", calories:"62"})
//console.log(fruits)
//console.log(fruits[4])

// to remove elements at certain indices we use splice
//fruits.splice(1,2);
//console.log(fruits)  

// we use  the forEach method to loop through the elements 
//fruits.forEach(fruit => console.log(fruits))
//fruits.forEach(fruits => console.log(fruits.name))

// -----------------map()----------

//const fruitNames =fruits.map(fruit => fruit.name)
//const fruitColors =fruits.map(fruit => fruit.color)
//const fruitCalories=fruits.map(function(fruit){
//    return fruit.calories;
//});
//console.log(fruitNames);
//console.log(fruitColors);
//console.log(fruitCalories);

// --------------- filter--------------
// it checks a conditions and returns the value 

const yellowFruit =fruits.filter(fruit => fruit.color === "yellow");
const lowCalories = fruits.filter(fruit => fruit.calories < 100);
const highCalories = fruits.filter(fruit => fruit.calories >= 100);
console.log(yellowFruit);
console.log(lowCalories);
console.log(highCalories);



