// array = a variable  like structure  that can hold 
//  more than 1 value

let fruits = ["apple", "orange" , "banana", "coconut"]

// To add an element at the end we use .push
fruits.push("mango");

// The .pop removes the last element
//fruits.pop();

// To add an element at the start we use unshift
//fruits.unshift("grapes")

// To remove an element form the beginning  we use shift
//fruits.shift()


console.log(fruits[0])
console.log(fruits[1])
console.log(fruits[2])
console.log(fruits[3])
console.log(fruits[4])

let numOfFruits = fruits.length;
console.log(`The number of fruits ${numOfFruits}`)

// To sort the array method we use . sort or .reverse
fruits.sort().reverse();

for(let fruit of fruits){
    console.log(fruit)
}


