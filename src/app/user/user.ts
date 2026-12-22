import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';

import { Role } from '../models/role.enums';
import { UserService } from '../services/user.service';
import { AlertService } from '../services/alert.service';
import { User } from '../models/user.model';


@Component({
  selector: 'app-user',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './user.html',
  styleUrls: ['./user.css']
})
export class UserComponent implements OnInit {


  Role = Role;

  roles = Object.values(Role);

  users: User[] = [];
  statusUpdatingIds = new Set<string>();

  loading = false;

  errorMessage = '';

  showForm = false;

  isEditMode = false;

  selectedUserId: string | null = null;

  userForm!: FormGroup;



  constructor(
    private userService: UserService,
    private fb: FormBuilder,
    private alertService: AlertService
  ){}



  ngOnInit(): void {


    console.log("USER COMPONENT INITIALISE");


    this.userForm = this.fb.group({

      nom: [
        '',
        Validators.required
      ],

      prenom: [
        '',
        Validators.required
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      role: [
        '',
        Validators.required
      ]

    });


    console.log("FORMULAIRE :", this.userForm.value);


    this.loadUsers();

  }






  toggleForm():void{


    this.showForm = !this.showForm;


    console.log(
      "Afficher formulaire :",
      this.showForm
    );


    if(!this.showForm){

      this.resetForm();

    }

  }






  resetForm(){


    console.log("RESET FORM");


    this.userForm.reset();

    this.isEditMode=false;

    this.selectedUserId=null;

  }







  openEditUser(user:User){


    console.log(
      "Utilisateur à modifier :",
      user
    );


    this.isEditMode=true;

    this.selectedUserId=user._id ?? null;


    this.userForm.patchValue({

      nom:user.nom,

      prenom:user.prenom,

      email:user.email,

      role:user.role

    });


    console.log(
      "Valeur formulaire modification :",
      this.userForm.value
    );


    this.showForm=true;

  }








  saveUser(){



    console.log(
      "SUBMIT FORM"
    );


    console.log(
      "Form valide :",
      this.userForm.valid
    );


    console.log(
      "Données envoyées :",
      this.userForm.value
    );



    if(this.userForm.invalid){

      console.log(
        "FORMULAIRE INVALID"
      );


      this.userForm.markAllAsTouched();

      return;

    }



    const data=this.userForm.value;





    if(this.isEditMode && this.selectedUserId){


      console.log(
        "MODE MODIFICATION"
      );


      console.log(
        "ID utilisateur :",
        this.selectedUserId
      );



      this.userService
      .updateUser(
        this.selectedUserId,
        data
      )
      .subscribe({

        next:(response)=>{


          console.log(
            "REPONSE MODIFICATION :",
            response
          );


          this.alertService.success(
            "Utilisateur modifié avec succès"
          );


          this.loadUsers();

          this.showForm=false;

          this.resetForm();

        },


        error:(err)=>{


          console.error(
            "ERREUR MODIFICATION :",
            err
          );


          this.alertService.error(
            "Erreur modification utilisateur"
          );

        }


      });


      return;

    }







    console.log(
      "MODE CREATION"
    );



    this.userService
    .createUser(data)
    .subscribe({

      next:(response)=>{


        console.log(
          "REPONSE CREATION :",
          response
        );



        this.alertService.success(
          "Utilisateur créé avec succès"
        );


        this.loadUsers();

        this.showForm=false;

        this.resetForm();


      },


      error:(err)=>{


        console.error(
          "ERREUR CREATION :",
          err
        );


        this.alertService.error(

          err.error?.message ||

          "Erreur création utilisateur"

        );

      }


    });


  }










  changeStatus(user:User){

    const userId = user._id;
    if (!userId) {

      console.log(
        "ID USER MANQUANT"
      );

      return;

    }

    if (this.statusUpdatingIds.has(userId)) {
      return;
    }



    const newStatus =

    user.status === 'ACTIVE'

    ?

    'DESACTIVE'

    :

    'ACTIVE';



    console.log(
      "NOUVEAU STATUS :",
      newStatus
    );



    this.statusUpdatingIds.add(userId);

    this.userService
    .updateStatus(
      userId,
      newStatus
    )
    .subscribe({

      next:(response)=>{


        console.log(
          "REPONSE STATUS :",
          response
        );



        user.status=newStatus as any;
        this.statusUpdatingIds.delete(userId);



        this.alertService.success(

          newStatus === 'ACTIVE'

          ?

          "Utilisateur activé"

          :

          "Utilisateur désactivé"

        );


      },



      error:(err)=>{


        console.error(
          "ERREUR STATUS :",
          err
        );

        this.statusUpdatingIds.delete(userId);


        this.alertService.error(
          "Erreur changement statut"
        );

      }


    });

  }










  deleteUser(user:User){



    console.log(
      "SUPPRESSION USER :",
      user
    );



    if(!user._id){

      console.log(
        "ID MANQUANT"
      );

      return;

    }





    if(!confirm(
      "Voulez-vous supprimer cet utilisateur ?"
    ))

    return;





    this.userService
    .deleteUser(user._id)
    .subscribe({


      next:(response)=>{


        console.log(
          "REPONSE SUPPRESSION :",
          response
        );


        this.alertService.success(
          "Utilisateur supprimé"
        );


        this.loadUsers();


      },



      error:(err)=>{


        console.error(
          "ERREUR SUPPRESSION :",
          err
        );


        this.alertService.error(
          "Erreur suppression"
        );


      }


    });



  }









  loadUsers(){



    console.log(
      "CHARGEMENT UTILISATEURS..."
    );



    this.loading=true;



    this.userService
    .getUsers()
    .subscribe({


      next:(users)=>{


        console.log(
          "UTILISATEURS RECUS :",
          users
        );



        this.users=users;



        this.loading=false;


      },



      error:(err)=>{


        console.error(
          "ERREUR CHARGEMENT USERS :",
          err
        );



        this.loading=false;



        this.alertService.error(
          "Impossible de charger les utilisateurs"
        );


      }


    });


  }



}