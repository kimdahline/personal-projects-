let username= "";

while(username===""|| username===null){
    console.log("Please enter your name");
    username = prompt("Enter your name:");
}
console.log(`Hello ${username} Welcome to the loop program!`);



let answer;
do{
    answer = prompt("Do you want to continue? (yes/no)")?.trim().toLowerCase();
} while(answer === "yes");{
    console.log("Thank you for using the loop program!");
}
