const person ={
    firstName: "Kim",
    lastName: "Dahline",
    age: 20,
    isEmployed: false,
    sayHalo: function(){
        console.log(`hello my name is ${this.firstName} ${this.lastName}`);
    }
}


const person1 ={
    firstName: "John",
    lastName: "Doe",
    age: 30,        
    isEmployed: true,
    sayHalo: function(){
        console.log(`hello my name is ${this.firstName} ${this.lastName}`);
    },
    eat:function(){
        console.log(`Am eating a krabby patty`)
    }
}


person.sayHalo();
console.log(person.firstName);
console.log(person.lastName);
console.log(person.age);
console.log(person.isEmployed);

person1.sayHalo();
console.log(person1.firstName);
console.log(person1.lastName);
console.log(person1.age);
console.log(person1.isEmployed);
person1.eat();