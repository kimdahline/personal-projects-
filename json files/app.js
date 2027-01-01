// so when we use JSON.stringify it returns the values in json a whole string 

//const name =["Spongbob", "Patrick", "squidward","sandy"];
//const jsonString = JSON.stringify(name);
//console.log(jsonString);
//console.log(name);

//const person ={
 //   "name": "spongbob",
  //  "age": 30,
  //  "isEmploymed":true,
  //  "hobbies":["jellyfishing", "karate","cooking"]
//}
//const jsonPerson =JSON.stringify(person)
//console.log(jsonPerson)

// parse converts a json string to a js object 

const jsonNames =`["Spongbob", "Patrick", "squidward","sandy"]`
const jsonPerson =`[{
     "name": "spongbob",
    "age": 30,
    "isEmploymed":true
},
{
 "name": "Dahline",
    "age": 20,
    "isEmploymed":false
},
{
     "name": "love ",
    "age": 22,
    "isEmploymed":true
},
{
     "name": "sandy",
    "age": 27,
    "isEmploymed":false
}

]`

const jsonPeople = `[{
     "name": "spongbob",
    "age": 30,
    "isEmploymed":true
},
{
 "name": "Dahline",
    "age": 20,
    "isEmploymed":false
},
{
     "name": "love ",
    "age": 22,
    "isEmploymed":true
},
{
     "name": "sandy",
    "age": 27,
    "isEmploymed":false
}

]`

const parsedData = JSON.parse(jsonNames);
console.log(jsonNames);
console.log(parsedData);

// fetch it helps use collect a json file 

fetch("people.json")
    .then(respond => respond.json())
    .then(value => console.log(value))

// if you want to iterate through each we use for each
fetch("people.json")
    .then(respond => respond.json())
    .then(values => values.forEach(value => console.log(value)))
    .catch(error => cpnsole.error(errorMessage));