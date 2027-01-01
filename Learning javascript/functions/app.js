 function happyBirthday(name, age) {
    console.log(`Happy Birthday to ${name}!`);
    console.log(`Happy Birthday to ${name}! You are now ${age}.`);
    console.log("Happy Birthday to you!");
}

happyBirthday("kimdahline", 20);
happyBirthday("Yamal", 19);
happyBirthday("Trey", 19);


function isEven(number){
    if(number % 2 === 0){
        return true;
    } else {
        return false;
    }
}
console.log(isEven(4));
console.log(isEven(5));




function isValidEmail(email) {
    if(email.includes("@") && email.includes(".")){
        return true;
    }else{
        return false;
    }
}

console.log(isValidEmail("kimdahline1@gmail.com"));
console.log(isValidEmail("invalid-email"));